import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';
import { ConversionTela, DatosTela, FiltrosTelas, Tela, UsoTela } from './tela';
import { Color } from './color';
import { ColoresService } from './colores.service';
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

const validarFactor: ValidatorFn = (control) => {
  const valor: unknown = control.value;
  return valor === null ||
    (typeof valor === 'number' &&
      Number.isFinite(valor) &&
      valor > 0 &&
      valor < 1e9 &&
      Number(valor.toFixed(6)) === valor)
    ? null
    : { conversion: true };
};

const validarKilogramos: ValidatorFn = (control) => {
  const valor: unknown = control.value;
  return typeof valor === 'number' &&
    Number.isFinite(valor) &&
    valor >= 0 &&
    valor < 1e12 &&
    Number(valor.toFixed(3)) === valor
    ? null
    : { kilogramos: true };
};

@Component({
  selector: 'app-telas',
  imports: [ReactiveFormsModule, DecimalPipe, DatePipe, TelaColoresComponent],
  templateUrl: './telas.component.html',
  styleUrl: './telas.component.css',
})
export class TelasComponent implements OnInit {
  private readonly servicio = inject(TelasService);
  private readonly servicioColores = inject(ColoresService);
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
  protected readonly uso = signal('todas');
  protected readonly usos: { valor: UsoTela; nombre: string }[] = [
    { valor: 'principal', nombre: 'Principal' },
    { valor: 'complemento', nombre: 'Complemento' },
    { valor: 'ambas', nombre: 'Ambas' },
  ];
  protected nombreUso(uso: UsoTela | null): string {
    return this.usos.find((opcion) => opcion.valor === uso)?.nombre ?? 'Sin definir';
  }
  private readonly filtrosAplicados = signal<FiltrosTelas>({});
  protected readonly hayFiltros = computed(
    () =>
      !!(
        this.filtrosAplicados().buscar ||
        this.filtrosAplicados().activa ||
        this.filtrosAplicados().uso
      ),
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
  protected readonly puedeEditar = computed(
    () =>
      this.puedeModificar() ||
      (this.puedeConsultarColores() &&
        [PERMISOS_TELAS.asignarColor, PERMISOS_TELAS.quitarColor, PERMISOS_COLORES.crear].some(
          (permiso) => this.sesion.tienePermisos([permiso]),
        )),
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
  protected readonly convirtiendo = signal(false);
  protected readonly resultadoConversion = signal<ConversionTela | null>(null);
  protected readonly errorConversion = signal('');
  protected readonly catalogoAlta = signal<Color[]>([]);
  protected readonly coloresAlta = signal<{ idColor: number | null; nombre: string }[]>([]);
  protected readonly colorExistente = signal<number | null>(null);
  protected readonly nombreColorNuevo = signal('');
  protected readonly errorColoresAlta = signal('');
  protected readonly cargandoCatalogo = signal(false);
  private generacionFormulario = 0;
  private valoresIniciales: DatosTela | null = null;
  private pulsacionExterior = false;
  protected readonly puedeAsignarAlta = computed(
    () => this.puedeCrear() && this.sesion.tienePermisos([PERMISOS_TELAS.asignarColor]),
  );
  protected readonly puedeElegirExistente = computed(
    () => this.puedeAsignarAlta() && this.sesion.tienePermisos([PERMISOS_COLORES.consultar]),
  );
  protected readonly puedeCrearColorAlta = computed(
    () => this.puedeAsignarAlta() && this.sesion.tienePermisos([PERMISOS_COLORES.crear]),
  );
  protected readonly cambiandoEstado = signal<number | null>(null);
  protected readonly errorListado = signal('');
  protected readonly errorFormulario = signal('');
  protected readonly aviso = signal('');
  protected readonly seleccionada = signal<Tela | null>(null);
  protected readonly modo = signal<'alta' | 'edicion' | 'detalle'>('alta');
  protected readonly ocupado = computed(
    () =>
      this.cargando() ||
      this.consultando() ||
      this.guardando() ||
      this.convirtiendo() ||
      this.cambiandoEstado() !== null,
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
    uso: this.constructorFormulario.control<UsoTela | null>(null),
    factorConversion: this.constructorFormulario.control<number | null>(null, validarFactor),
  });
  protected readonly formularioConversion = this.constructorFormulario.group({
    kilogramos: this.constructorFormulario.control<number | null>(null, validarKilogramos),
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
    const uso = this.uso();
    if (uso === 'principal' || uso === 'complemento' || uso === 'ambas') filtros.uso = uso;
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
    this.generacionFormulario++;
    this.configurarObligatorios(true);
    this.formulario.reset({
      nombre: '',
      unidadMedida: 'M',
      anchoReferenciaCm: null,
      uso: null,
      factorConversion: null,
    });
    this.coloresAlta.set([]);
    this.catalogoAlta.set([]);
    this.colorExistente.set(null);
    this.nombreColorNuevo.set('');
    this.errorColoresAlta.set('');
    this.limpiarConversion();
    this.valoresIniciales = this.formulario.getRawValue();
    this.pulsacionExterior = false;
    this.editor().nativeElement.showModal();
    if (this.puedeElegirExistente()) void this.cargarCatalogoAlta();
  }

  protected async abrirTela(tela: Tela, modo: 'edicion' | 'detalle'): Promise<void> {
    if (this.ocupado() || !this.puedeConsultar() || (modo === 'edicion' && !this.puedeEditar()))
      return;
    this.consultando.set(true);
    this.errorListado.set('');
    this.aviso.set('');
    try {
      const actual = await this.servicio.obtener(tela.idTela);
      this.seleccionada.set(actual);
      this.modo.set(modo);
      this.errorFormulario.set('');
      this.configurarObligatorios(false);
      this.limpiarConversion();
      this.formulario.reset({
        nombre: actual.nombre,
        unidadMedida: actual.unidadMedida,
        anchoReferenciaCm: actual.anchoReferenciaCm,
        uso: actual.uso,
        factorConversion: actual.factorConversion,
      });
      this.valoresIniciales = this.formulario.getRawValue();
      this.pulsacionExterior = false;
      this.editor().nativeElement.showModal();
    } catch (error) {
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos consultar la tela. Intentá nuevamente.'),
      );
    } finally {
      this.consultando.set(false);
    }
  }

  protected iniciarCierreExterior(evento: PointerEvent): void {
    this.pulsacionExterior = evento.button === 0 && this.esExterior(evento);
  }

  protected cerrarDesdeExterior(evento: MouseEvent): void {
    const cerrar = this.pulsacionExterior && this.esExterior(evento);
    this.pulsacionExterior = false;
    if (cerrar) this.cerrarFormulario();
  }

  private esExterior(evento: MouseEvent): boolean {
    const dialogo = this.editor().nativeElement;
    if (evento.target !== dialogo) return false;
    const limites = dialogo.getBoundingClientRect();
    return (
      evento.clientX < limites.left ||
      evento.clientX > limites.right ||
      evento.clientY < limites.top ||
      evento.clientY > limites.bottom
    );
  }

  private hayCambiosPendientes(): boolean {
    if (this.modo() === 'detalle') return false;
    const actual = this.formulario.getRawValue();
    const inicial = this.valoresIniciales;
    const cambioTela =
      inicial !== null &&
      (Object.keys(actual) as (keyof DatosTela)[]).some(
        (campo) => !Object.is(actual[campo], inicial[campo]),
      );
    return (
      cambioTela ||
      (this.modo() === 'alta' &&
        (this.coloresAlta().length > 0 ||
          this.nombreColorNuevo() !== '' ||
          this.colorExistente() !== null)) ||
      (this.editorColores()?.tieneCambiosPendientes() ?? false)
    );
  }

  protected cerrarFormulario(evento?: Event): void {
    evento?.preventDefault();
    this.pulsacionExterior = false;
    if (!this.editor().nativeElement.open) return;
    if (this.guardando() || this.coloresOcupados() || this.convirtiendo()) return;
    if (
      this.hayCambiosPendientes() &&
      !window.confirm(
        'Hay cambios sin guardar. Si cerrás, se perderán los datos pendientes. ¿Querés cerrar sin guardar?',
      )
    )
      return;
    this.editor().nativeElement.close();
    this.valoresIniciales = null;
    this.seleccionada.set(null);
    this.generacionFormulario++;
    this.cargandoCatalogo.set(false);
    this.limpiarConversion();
  }

  protected async guardar(): Promise<void> {
    if (
      this.guardando() ||
      this.coloresOcupados() ||
      this.cargandoCatalogo() ||
      !this.puedeGuardar()
    )
      return;
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;

    this.guardando.set(true);
    this.errorFormulario.set('');
    this.aviso.set('');
    const datos: DatosTela = this.formulario.getRawValue();
    const seleccionada = this.seleccionada();
    if (
      !seleccionada &&
      ((this.puedeCrearColorAlta() && this.nombreColorNuevo()) ||
        (this.puedeElegirExistente() && this.colorExistente() !== null))
    ) {
      this.errorFormulario.set(
        'Agregá el color a la selección o limpiá el campo antes de guardar.',
      );
      this.guardando.set(false);
      return;
    }
    if (
      !seleccionada &&
      this.coloresAlta().length &&
      (!this.puedeAsignarAlta() ||
        (this.coloresAlta().some((c) => c.idColor === null) && !this.puedeCrearColorAlta()))
    ) {
      this.errorFormulario.set(
        'No tenés permisos para guardar los colores seleccionados. Podés retirarlos de la selección.',
      );
      this.guardando.set(false);
      return;
    }
    try {
      if (seleccionada) {
        await this.servicio.modificar(seleccionada.idTela, datos);
      } else {
        if (datos.uso === null || datos.factorConversion === null) return;
        await this.servicio.crear({
          ...datos,
          uso: datos.uso,
          factorConversion: datos.factorConversion,
          ...(this.coloresAlta().length
            ? {
                colores: this.coloresAlta().map((color) =>
                  color.idColor === null ? { nombre: color.nombre } : { idColor: color.idColor },
                ),
              }
            : {}),
        });
      }
      this.aviso.set(
        seleccionada ? 'Los cambios se guardaron.' : 'La tela se registró correctamente.',
      );
      this.editor().nativeElement.close();
      this.seleccionada.set(null);
      this.generacionFormulario++;
      this.cargandoCatalogo.set(false);
      this.limpiarConversion();
      await this.consultarTelas(this.filtrosAplicados());
    } catch (error) {
      this.errorFormulario.set(
        error instanceof HttpErrorResponse && error.status === 404 && !seleccionada
          ? 'Algún color seleccionado ya no está disponible. Actualizá el catálogo y revisá la selección.'
          : this.obtenerError(error, 'No pudimos guardar la tela. Intentá nuevamente.'),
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

  private configurarObligatorios(alta: boolean): void {
    this.formulario.controls.uso.setValidators(alta ? Validators.required : []);
    this.formulario.controls.factorConversion.setValidators(
      alta ? [Validators.required, validarFactor] : validarFactor,
    );
    this.formulario.controls.uso.updateValueAndValidity();
    this.formulario.controls.factorConversion.updateValueAndValidity();
  }

  protected cambiarUnidad(): void {
    this.formulario.controls.factorConversion.setValue(null);
    this.formulario.controls.factorConversion.markAsTouched();
    this.resultadoConversion.set(null);
  }

  protected async cargarCatalogoAlta(): Promise<void> {
    if (this.guardando() || this.cargandoCatalogo() || !this.puedeElegirExistente()) return;
    const generacion = this.generacionFormulario;
    this.cargandoCatalogo.set(true);
    this.errorColoresAlta.set('');
    try {
      const catalogo = await this.servicioColores.listar();
      if (generacion === this.generacionFormulario) this.catalogoAlta.set(catalogo);
    } catch (error) {
      if (generacion === this.generacionFormulario)
        this.errorColoresAlta.set(
          this.obtenerError(
            error,
            'No pudimos cargar los colores. Podés reintentar sin perder la selección.',
          ),
        );
    } finally {
      if (generacion === this.generacionFormulario) this.cargandoCatalogo.set(false);
    }
  }

  protected agregarColor(nuevo = false): void {
    if (
      this.guardando() ||
      !this.puedeAsignarAlta() ||
      (nuevo ? !this.puedeCrearColorAlta() : !this.puedeElegirExistente())
    )
      return;
    const existente = this.catalogoAlta().find((c) => c.idColor === this.colorExistente());
    const color = nuevo ? { idColor: null, nombre: this.nombreColorNuevo() } : existente;
    if (!color || !color.nombre.trim() || [...color.nombre].length > 40) {
      this.errorColoresAlta.set('Elegí un color o ingresá un nombre de hasta 40 caracteres.');
      return;
    }
    if (
      this.coloresAlta().some(
        (c) => c.nombre === color.nombre || (color.idColor !== null && c.idColor === color.idColor),
      )
    ) {
      this.errorColoresAlta.set('Este color ya está seleccionado.');
      return;
    }
    if (nuevo && this.catalogoAlta().some((c) => c.nombre === color.nombre)) {
      this.errorColoresAlta.set(
        'Ese color ya existe en el catálogo. Elegilo como color existente.',
      );
      return;
    }
    if (this.coloresAlta().length >= 100) {
      this.errorColoresAlta.set('Podés seleccionar hasta 100 colores.');
      return;
    }
    this.coloresAlta.update((colores) => [...colores, color]);
    this.nombreColorNuevo.set('');
    this.colorExistente.set(null);
    this.errorColoresAlta.set('');
  }

  protected retirarColorAlta(indice: number): void {
    if (!this.guardando())
      this.coloresAlta.update((colores) => colores.filter((_, i) => i !== indice));
  }

  protected limpiarConversion(): void {
    this.resultadoConversion.set(null);
    this.errorConversion.set('');
    this.formularioConversion.reset();
  }

  protected async calcularConversion(): Promise<void> {
    const tela = this.seleccionada();
    if (
      this.ocupado() ||
      this.coloresOcupados() ||
      this.modo() !== 'detalle' ||
      !this.puedeConsultar() ||
      !tela ||
      tela.factorConversion === null
    )
      return;
    this.formularioConversion.markAllAsTouched();
    const kilogramos = this.formularioConversion.controls.kilogramos.value;
    if (this.formularioConversion.invalid || kilogramos === null) return;
    this.convirtiendo.set(true);
    this.resultadoConversion.set(null);
    this.errorConversion.set('');
    try {
      const calculo = await this.servicio.convertir(tela.idTela, kilogramos);
      this.resultadoConversion.set(calculo);
      const actual: Tela = {
        ...tela,
        factorConversion: calculo.factorConversion,
        unidadConversion: calculo.unidadConversion,
        unidadMedida: calculo.unidadConversion === 'm/kg' ? 'KG' : 'M',
      };
      this.seleccionada.set(actual);
      this.telas.update((telas) =>
        telas.map((item) => (item.idTela === actual.idTela ? actual : item)),
      );
      this.formulario.controls.unidadMedida.setValue(actual.unidadMedida);
      this.formulario.controls.factorConversion.setValue(actual.factorConversion);
    } catch (error) {
      this.errorConversion.set(
        error instanceof HttpErrorResponse && error.status === 409
          ? 'Completá la conversión de la tela antes de calcular metros.'
          : this.obtenerError(error, 'No pudimos calcular los metros. Intentá nuevamente.'),
      );
    } finally {
      this.convirtiendo.set(false);
    }
  }

  private obtenerError(error: unknown, mensaje: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) return 'Revisá los datos ingresados.';
      if (error.status === 401) return 'Tu sesión venció. Volvé a ingresar.';
      if (error.status === 403) return 'No tenés permisos para realizar esta operación.';
      if (error.status === 404) return 'La tela ya no está disponible. Actualizá el listado.';
      if (error.status === 409)
        return 'La operación entra en conflicto con los datos existentes. Revisá el nombre de la tela y los colores seleccionados.';
    }
    return mensaje;
  }
}
