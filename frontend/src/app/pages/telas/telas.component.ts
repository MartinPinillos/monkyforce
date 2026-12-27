import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';
import { DatosTela, FiltrosTelas, Tela } from './tela';
import { TelasService } from './telas.service';
import { TelaColoresComponent } from './tela-colores.component';

const validarNombre: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() && [...control.value].length <= 120
    ? null
    : { nombre: true };

const validarAncho: ValidatorFn = (control) => {
  const ancho: unknown = control.value;
  return ancho === null ||
    (typeof ancho === 'number' &&
      Number.isFinite(ancho) &&
      Math.abs(ancho) < 1e13 &&
      Number(ancho.toFixed(3)) === ancho)
    ? null
    : { ancho: true };
};

@Component({
  selector: 'app-telas',
  imports: [ReactiveFormsModule, DecimalPipe, TelaColoresComponent],
  templateUrl: './telas.component.html',
  styleUrl: './telas.component.css',
})
export class TelasComponent implements OnInit {
  private readonly servicio = inject(TelasService);
  private readonly sesion = inject(AuthService);
  private readonly constructorFormulario = inject(FormBuilder);
  private readonly editor = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  private readonly editorColores = viewChild(TelaColoresComponent);
  protected readonly coloresOcupados = computed(() => this.editorColores()?.ocupado() ?? false);
  protected readonly puedeConsultarColores = computed(() =>
    this.sesion.tienePermisos([PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar]),
  );

  protected readonly telas = signal<Tela[]>([]);
  protected readonly busqueda = signal('');
  protected readonly estado = signal('todas');
  private readonly filtrosAplicados = signal<FiltrosTelas>({});
  protected readonly hayFiltros = computed(
    () => !!(this.filtrosAplicados().buscar || this.filtrosAplicados().activa),
  );
  protected readonly puedeConsultar = computed(() =>
    this.sesion.tienePermisos([PERMISOS_TELAS.consultar]),
  );
  protected readonly puedeCrear = computed(
    () => this.puedeConsultar() && this.sesion.tienePermisos([PERMISOS_TELAS.crear]),
  );
  protected readonly puedeModificar = computed(
    () => this.puedeConsultar() && this.sesion.tienePermisos([PERMISOS_TELAS.modificar]),
  );
  protected readonly puedeDesactivar = computed(
    () => this.puedeConsultar() && this.sesion.tienePermisos([PERMISOS_TELAS.desactivar]),
  );
  protected readonly puedeReactivar = computed(
    () => this.puedeModificar() && this.sesion.tienePermisos([PERMISOS_TELAS.reactivar]),
  );
  protected readonly puedeGuardar = computed(() =>
    this.modo() === 'alta' ? this.puedeCrear() : this.modo() === 'edicion' && this.puedeModificar(),
  );
  protected readonly cargando = signal(false);
  protected readonly consultando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly cambiandoEstado = signal<number | null>(null);
  protected readonly errorListado = signal('');
  protected readonly errorFormulario = signal('');
  protected readonly aviso = signal('');
  protected readonly seleccionada = signal<Tela | null>(null);
  protected readonly modo = signal<'alta' | 'edicion' | 'detalle'>('alta');
  protected readonly ocupado = computed(
    () =>
      this.cargando() || this.consultando() || this.guardando() || this.cambiandoEstado() !== null,
  );
  protected readonly tituloFormulario = computed(() => {
    if (this.modo() === 'detalle') return 'Detalle de tela';
    return this.modo() === 'edicion' ? 'Editar tela' : 'Nueva tela';
  });
  protected readonly telasVisibles = computed(() =>
    [...this.telas()].sort((primera, segunda) =>
      primera.nombre.localeCompare(segunda.nombre, 'es'),
    ),
  );
  protected readonly formulario = this.constructorFormulario.group({
    nombre: this.constructorFormulario.nonNullable.control('', validarNombre),
    unidadMedida: this.constructorFormulario.nonNullable.control<'M' | 'KG'>(
      'M',
      Validators.required,
    ),
    anchoReferenciaCm: this.constructorFormulario.control<number | null>(null, validarAncho),
  });

  ngOnInit(): void {
    void this.cargarTelas();
  }

  protected async cargarTelas(evento?: Event): Promise<void> {
    evento?.preventDefault();
    if (this.ocupado() || !this.puedeConsultar()) return;
    const filtros: FiltrosTelas = {};
    const buscar = this.busqueda().trim();
    const estado = this.estado();
    if (buscar) filtros.buscar = buscar;
    if (estado === 'Y' || estado === 'N') filtros.activa = estado;
    await this.consultarTelas(filtros);
  }

  private async consultarTelas(filtros: FiltrosTelas): Promise<void> {
    this.cargando.set(true);
    this.errorListado.set('');
    this.filtrosAplicados.set(filtros);
    try {
      this.telas.set(await this.servicio.listar(filtros));
    } catch (error) {
      this.telas.set([]);
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos cargar las telas. Intentá nuevamente.'),
      );
    } finally {
      this.cargando.set(false);
    }
  }

  protected nuevaTela(): void {
    if (this.ocupado() || !this.puedeCrear()) return;
    this.seleccionada.set(null);
    this.modo.set('alta');
    this.errorFormulario.set('');
    this.formulario.reset({ nombre: '', unidadMedida: 'M', anchoReferenciaCm: null });
    this.editor().nativeElement.showModal();
  }

  protected async abrirTela(tela: Tela, modo: 'edicion' | 'detalle'): Promise<void> {
    if (this.ocupado() || !this.puedeConsultar() || (modo === 'edicion' && !this.puedeModificar()))
      return;
    this.consultando.set(true);
    this.errorListado.set('');
    this.aviso.set('');
    try {
      const actual = await this.servicio.obtener(tela.idTela);
      this.seleccionada.set(actual);
      this.modo.set(modo);
      this.errorFormulario.set('');
      this.formulario.reset({
        nombre: actual.nombre,
        unidadMedida: actual.unidadMedida,
        anchoReferenciaCm: actual.anchoReferenciaCm,
      });
      this.editor().nativeElement.showModal();
    } catch (error) {
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos consultar la tela. Intentá nuevamente.'),
      );
    } finally {
      this.consultando.set(false);
    }
  }

  protected cerrarFormulario(evento?: Event): void {
    if (this.guardando() || this.coloresOcupados()) {
      evento?.preventDefault();
      return;
    }
    this.editor().nativeElement.close();
    this.seleccionada.set(null);
  }

  protected async guardar(): Promise<void> {
    if (this.guardando() || this.coloresOcupados() || !this.puedeGuardar()) return;
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;

    this.guardando.set(true);
    this.errorFormulario.set('');
    this.aviso.set('');
    const datos: DatosTela = this.formulario.getRawValue();
    const seleccionada = this.seleccionada();
    try {
      if (seleccionada) {
        await this.servicio.modificar(seleccionada.idTela, datos);
      } else {
        await this.servicio.crear(datos);
      }
      this.aviso.set(
        seleccionada ? 'Los cambios se guardaron.' : 'La tela se registró correctamente.',
      );
      this.editor().nativeElement.close();
      this.seleccionada.set(null);
      await this.consultarTelas(this.filtrosAplicados());
    } catch (error) {
      this.errorFormulario.set(
        this.obtenerError(error, 'No pudimos guardar la tela. Intentá nuevamente.'),
      );
    } finally {
      this.guardando.set(false);
    }
  }

  protected async cambiarEstado(tela: Tela): Promise<void> {
    if (this.ocupado() || !this.puedeCambiarEstado(tela)) return;
    const desactivar = tela.activa === 'Y';
    const accion = desactivar ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Querés ${accion} la tela «${tela.nombre}»?`)) return;

    this.cambiandoEstado.set(tela.idTela);
    this.errorListado.set('');
    this.aviso.set('');
    try {
      if (desactivar) {
        await this.servicio.desactivar(tela.idTela);
      } else {
        await this.servicio.activar(tela.idTela);
      }
      this.aviso.set(desactivar ? 'La tela se desactivó.' : 'La tela se activó.');
      await this.consultarTelas(this.filtrosAplicados());
    } catch (error) {
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos cambiar el estado de la tela. Intentá nuevamente.'),
      );
    } finally {
      this.cambiandoEstado.set(null);
    }
  }

  protected puedeCambiarEstado(tela: Tela): boolean {
    return tela.activa === 'Y' ? this.puedeDesactivar() : this.puedeReactivar();
  }

  private obtenerError(error: unknown, mensaje: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) return 'Revisá los datos ingresados.';
      if (error.status === 401) return 'Tu sesión venció. Volvé a ingresar.';
      if (error.status === 403) return 'No tenés permisos para realizar esta operación.';
      if (error.status === 404) return 'La tela ya no está disponible. Actualizá el listado.';
      if (error.status === 409)
        return 'La operación entra en conflicto con los datos existentes. Revisá el nombre de la tela.';
    }
    return mensaje;
  }
}
