import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { UsuarioSesion } from './usuario-sesion';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly clienteHttp = inject(HttpClient);
  private readonly usuarioActual = signal<UsuarioSesion | null>(null);
  readonly usuario = this.usuarioActual.asReadonly();
  readonly consultandoSesion = signal(false);
  readonly cerrandoSesion = signal(false);
  readonly errorConexion = signal('');

  private sesionConsultada = false;
  private consultaPendiente: Promise<void> | null = null;
  private renovacionPendiente: Promise<void> | null = null;
  // Permite ignorar respuestas de una sesión anterior.
  private versionSesion = 0;
  // Evita otra renovación por un 401 que llegó después de renovar el acceso.
  private versionAcceso = 0;

  obtenerVersionSesion(): number {
    return this.versionSesion;
  }

  obtenerVersionAcceso(): number {
    return this.versionAcceso;
  }

  async iniciarSesion(nombreUsuario: string, clave: string): Promise<void> {
    const versionSesion = this.invalidarRespuestasPendientes();

    const usuario = await firstValueFrom(
      this.clienteHttp.post<UsuarioSesion>(`${entorno.urlApi}/auth/login`, {
        loginName: nombreUsuario,
        password: clave,
      }),
    );

    if (versionSesion !== this.versionSesion) {
      throw new Error('La sesión cambió mientras se iniciaba sesión.');
    }

    this.actualizarAcceso(usuario);
  }

  restaurarSesion(): Promise<void> {
    if (this.sesionConsultada) return Promise.resolve();
    if (this.consultaPendiente) return this.consultaPendiente;

    const versionSesion = this.versionSesion;
    this.consultandoSesion.set(true);
    this.errorConexion.set('');

    const consulta = firstValueFrom(
      this.clienteHttp.get<UsuarioSesion>(`${entorno.urlApi}/auth/sesion`),
    )
      .then((usuario) => {
        if (versionSesion !== this.versionSesion) return;
        this.usuarioActual.set(usuario);
        this.sesionConsultada = true;
      })
      .catch((error: unknown) => {
        if (versionSesion !== this.versionSesion) return;
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.descartarSesion(versionSesion);
          return;
        }
        this.errorConexion.set(
          'No pudimos verificar tu sesión. Revisá la conexión e intentá nuevamente.',
        );
        throw error;
      })
      .finally(() => {
        if (this.consultaPendiente === consulta) {
          this.consultaPendiente = null;
          this.consultandoSesion.set(false);
        }
      });

    this.consultaPendiente = consulta;
    return consulta;
  }

  renovarSesion(versionSesion: number, versionAcceso: number): Promise<void> {
    if (versionSesion !== this.versionSesion || this.cerrandoSesion()) {
      return Promise.reject(new Error('La sesión cambió antes de renovarse.'));
    }
    if (versionAcceso !== this.versionAcceso) return Promise.resolve();
    if (this.renovacionPendiente) return this.renovacionPendiente;

    const renovacion = firstValueFrom(
      this.clienteHttp.post<UsuarioSesion>(`${entorno.urlApi}/auth/renovar-sesion`, {}),
    )
      .then((usuario) => {
        if (versionSesion !== this.versionSesion || this.cerrandoSesion()) {
          throw new Error('La sesión cambió mientras se renovaba.');
        }
        this.actualizarAcceso(usuario);
      })
      .finally(() => {
        if (this.renovacionPendiente === renovacion) this.renovacionPendiente = null;
      });

    this.renovacionPendiente = renovacion;
    return renovacion;
  }

  async cerrarSesion(): Promise<void> {
    const versionSesion = this.invalidarRespuestasPendientes();
    this.cerrandoSesion.set(true);

    try {
      await firstValueFrom(this.clienteHttp.post<void>(`${entorno.urlApi}/auth/logout`, {}));
      this.descartarSesion(versionSesion);
    } catch (error) {
      this.sesionConsultada = false;
      throw error;
    } finally {
      this.cerrandoSesion.set(false);
    }
  }

  descartarSesion(versionSesion = this.versionSesion): boolean {
    if (versionSesion !== this.versionSesion) return false;
    this.invalidarRespuestasPendientes();
    this.actualizarAcceso(null);
    return true;
  }

  tienePermisos(permisos: readonly string[]): boolean {
    const usuario = this.usuario();
    return !!usuario && permisos.every((permiso) => usuario.permissions.includes(permiso));
  }

  private invalidarRespuestasPendientes(): number {
    this.versionSesion++;
    this.consultaPendiente = null;
    this.renovacionPendiente = null;
    this.consultandoSesion.set(false);
    return this.versionSesion;
  }

  private actualizarAcceso(usuario: UsuarioSesion | null): void {
    this.usuarioActual.set(usuario);
    this.sesionConsultada = true;
    this.versionAcceso++;
    this.errorConexion.set('');
  }
}
