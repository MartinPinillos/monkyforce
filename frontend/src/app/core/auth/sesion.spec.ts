import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { guardSesion } from './sesion.guard';
import { interceptorSesion } from './sesion.interceptor';
import { AuthService } from './auth.service';

describe('Sesión', () => {
  let clienteHttp: HttpClient;
  let controladorHttp: HttpTestingController;
  let sesion: AuthService;
  const usuario = { id: 1, loginName: 'operador', roles: ['OPERADOR'], permissions: ['VER'] };
  const enrutador = { navigate: vi.fn(), createUrlTree: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    enrutador.navigate.mockResolvedValue(true);
    enrutador.createUrlTree.mockImplementation((destino) => destino);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorSesion])),
        provideHttpClientTesting(),
        { provide: Router, useValue: enrutador },
      ],
    });
    clienteHttp = TestBed.inject(HttpClient);
    controladorHttp = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(AuthService);
  });

  afterEach(() => controladorHttp.verify());

  async function ingresar(): Promise<void> {
    const ingreso = sesion.iniciarSesion('operador', 'clave');
    const peticion = controladorHttp.expectOne(`${entorno.urlApi}/auth/login`);
    expect(peticion.request.withCredentials).toBe(true);
    expect(peticion.request.body).toEqual({ loginName: 'operador', password: 'clave' });
    peticion.flush(usuario);
    await ingreso;
  }

  async function esperarRespuesta(): Promise<void> {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }

  it('comparte la consulta inicial y espera la respuesta antes de permitir el acceso', async () => {
    const ruta = { data: {} } as ActivatedRouteSnapshot;
    const acceso = TestBed.runInInjectionContext(() =>
      guardSesion(ruta, {} as RouterStateSnapshot),
    );
    const consulta = sesion.restaurarSesion();
    expect(sesion.consultandoSesion()).toBe(true);
    expect(sesion.usuario()).toBeNull();
    controladorHttp.expectOne(`${entorno.urlApi}/auth/sesion`).flush(usuario);
    expect(await acceso).toBe(true);
    await consulta;
    expect(sesion.consultandoSesion()).toBe(false);
    expect(sesion.usuario()).toEqual(usuario);
  });

  it('no intenta renovar un login con credenciales incorrectas', async () => {
    const ingreso = sesion.iniciarSesion('operador', 'incorrecta').catch((error) => error);
    controladorHttp
      .expectOne(`${entorno.urlApi}/auth/login`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect((await ingreso).status).toBe(401);
    expect(sesion.usuario()).toBeNull();
    expect(enrutador.navigate).not.toHaveBeenCalled();
  });

  it('renueva una sola vez para solicitudes simultáneas y para un 401 que llega tarde', async () => {
    await ingresar();
    const primera = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/uno`));
    const segunda = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/dos`));
    const tercera = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/tres`));
    const peticionTardia = controladorHttp.expectOne(`${entorno.urlApi}/tres`);
    controladorHttp
      .expectOne(`${entorno.urlApi}/uno`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    controladorHttp
      .expectOne(`${entorno.urlApi}/dos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    controladorHttp.expectOne(`${entorno.urlApi}/auth/renovar-sesion`).flush(usuario);
    await esperarRespuesta();
    controladorHttp.expectOne(`${entorno.urlApi}/uno`).flush({ ok: true });
    controladorHttp.expectOne(`${entorno.urlApi}/dos`).flush({ ok: true });
    peticionTardia.flush({}, { status: 401, statusText: 'Unauthorized' });
    await esperarRespuesta();
    controladorHttp.expectNone(`${entorno.urlApi}/auth/renovar-sesion`);
    controladorHttp.expectOne(`${entorno.urlApi}/tres`).flush({ ok: true });
    expect(await Promise.all([primera, segunda, tercera])).toEqual([
      { ok: true },
      { ok: true },
      { ok: true },
    ]);
  });

  it('vuelve al login si el refresh venció', async () => {
    await ingresar();
    const consulta = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/datos`)).catch(
      (error) => error,
    );
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    controladorHttp
      .expectOne(`${entorno.urlApi}/auth/renovar-sesion`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect((await consulta).status).toBe(401);
    expect(sesion.usuario()).toBeNull();
    expect(enrutador.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
  });

  it('reintenta una sola vez si la API sigue respondiendo 401', async () => {
    await ingresar();
    const consulta = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/datos`)).catch(
      (error) => error,
    );
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    controladorHttp.expectOne(`${entorno.urlApi}/auth/renovar-sesion`).flush(usuario);
    await esperarRespuesta();
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect((await consulta).status).toBe(401);
    expect(sesion.usuario()).toBeNull();
    expect(enrutador.navigate).toHaveBeenCalledExactlyOnceWith(['/login']);
  });

  it('conserva la sesión si falla el endpoint después de renovar', async () => {
    await ingresar();
    const consulta = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/datos`)).catch(
      (error) => error,
    );
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    controladorHttp.expectOne(`${entorno.urlApi}/auth/renovar-sesion`).flush(usuario);
    await esperarRespuesta();
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 500, statusText: 'Server Error' });
    expect((await consulta).status).toBe(500);
    expect(sesion.usuario()).toEqual(usuario);
    expect(enrutador.navigate).not.toHaveBeenCalled();
  });

  it('muestra acceso denegado ante un 403 y conserva la sesión', async () => {
    await ingresar();
    const consulta = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/datos`)).catch(
      (error) => error,
    );
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 403, statusText: 'Forbidden' });
    expect((await consulta).status).toBe(403);
    expect(sesion.usuario()).toEqual(usuario);
    expect(enrutador.navigate).toHaveBeenCalledExactlyOnceWith(['/acceso-denegado']);
  });

  it('exige todos los permisos indicados en la ruta', async () => {
    await ingresar();
    const ruta = { data: { permisos: ['VER', 'EDITAR'] } } as unknown as ActivatedRouteSnapshot;
    const acceso = TestBed.runInInjectionContext(() =>
      guardSesion(ruta, {} as RouterStateSnapshot),
    );
    expect(await acceso).toEqual(['/acceso-denegado']);
    expect(sesion.tienePermisos(['VER'])).toBe(true);
  });

  it('no restaura una sesión si el usuario salió durante la renovación', async () => {
    await ingresar();
    const consulta = firstValueFrom(clienteHttp.get(`${entorno.urlApi}/datos`)).catch(
      (error) => error,
    );
    controladorHttp
      .expectOne(`${entorno.urlApi}/datos`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    const renovacion = controladorHttp.expectOne(`${entorno.urlApi}/auth/renovar-sesion`);
    const salida = sesion.cerrarSesion();
    controladorHttp
      .expectOne(`${entorno.urlApi}/auth/logout`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await salida;
    renovacion.flush(usuario);
    expect(await consulta).toBeInstanceOf(Error);
    expect(sesion.usuario()).toBeNull();
    controladorHttp.expectNone(`${entorno.urlApi}/datos`);
  });

  it('no aplica una consulta pendiente después del cierre de sesión', async () => {
    const consulta = sesion.restaurarSesion();
    const peticion = controladorHttp.expectOne(`${entorno.urlApi}/auth/sesion`);
    const salida = sesion.cerrarSesion();
    controladorHttp
      .expectOne(`${entorno.urlApi}/auth/logout`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await salida;
    peticion.flush(usuario);
    await consulta;
    expect(sesion.usuario()).toBeNull();
  });

  it('conserva al usuario y permite reintentar si falla el logout', async () => {
    await ingresar();
    const salida = sesion.cerrarSesion().catch((error) => error);
    controladorHttp.expectOne(`${entorno.urlApi}/auth/logout`).error(new ProgressEvent('error'));
    expect(await salida).toBeInstanceOf(HttpErrorResponse);
    expect(sesion.usuario()).toEqual(usuario);
    expect(sesion.cerrandoSesion()).toBe(false);
  });

  it('no agrega credenciales a solicitudes de otros servidores', async () => {
    const consulta = firstValueFrom(clienteHttp.get('https://ejemplo.com/datos'));
    const peticion = controladorHttp.expectOne('https://ejemplo.com/datos');
    expect(peticion.request.withCredentials).toBe(false);
    peticion.flush({});
    await consulta;
  });
});
