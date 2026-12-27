import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { DatosTela, Tela } from './tela';
import { TelasService } from './telas.service';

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
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './telas.component.html',
  styleUrl: './telas.component.css',
})
export class TelasComponent implements OnInit {
  private readonly servicio = inject(TelasService);
  private readonly constructorFormulario = inject(FormBuilder);
  private readonly editor = viewChild.required<ElementRef<HTMLDialogElement>>('editor');

  protected readonly telas = signal<Tela[]>([]);
  protected readonly busqueda = signal('');
  protected readonly estado = signal('todas');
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
  protected readonly telasVisibles = computed(() => {
    const busqueda = this.busqueda().trim().toLocaleLowerCase('es');
    return this.telas()
      .filter(
        (tela) =>
          tela.nombre.toLocaleLowerCase('es').includes(busqueda) &&
          (this.estado() === 'todas' || tela.activa === this.estado()),
      )
      .sort((primera, segunda) => primera.nombre.localeCompare(segunda.nombre, 'es'));
  });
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

  protected async cargarTelas(): Promise<void> {
    if (this.ocupado()) return;
    this.cargando.set(true);
    this.errorListado.set('');
    try {
      this.telas.set(await this.servicio.listar());
    } catch (error) {
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos cargar las telas. Intentá nuevamente.'),
      );
    } finally {
      this.cargando.set(false);
    }
  }

  protected nuevaTela(): void {
    if (this.ocupado()) return;
    this.seleccionada.set(null);
    this.modo.set('alta');
    this.errorFormulario.set('');
    this.formulario.reset({ nombre: '', unidadMedida: 'M', anchoReferenciaCm: null });
    this.editor().nativeElement.showModal();
  }

  protected async abrirTela(tela: Tela, modo: 'edicion' | 'detalle'): Promise<void> {
    if (this.ocupado()) return;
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
    if (this.guardando()) {
      evento?.preventDefault();
      return;
    }
    this.editor().nativeElement.close();
  }

  protected async guardar(): Promise<void> {
    if (this.guardando() || this.modo() === 'detalle') return;
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;

    this.guardando.set(true);
    this.errorFormulario.set('');
    this.aviso.set('');
    const datos: DatosTela = this.formulario.getRawValue();
    const seleccionada = this.seleccionada();
    try {
      const tela = seleccionada
        ? await this.servicio.modificar(seleccionada.idTela, datos)
        : await this.servicio.crear(datos);
      this.actualizarTela(tela);
      this.aviso.set(
        seleccionada ? 'Los cambios se guardaron.' : 'La tela se registró correctamente.',
      );
      this.editor().nativeElement.close();
    } catch (error) {
      this.errorFormulario.set(
        this.obtenerError(error, 'No pudimos guardar la tela. Intentá nuevamente.'),
      );
    } finally {
      this.guardando.set(false);
    }
  }

  protected async cambiarEstado(tela: Tela): Promise<void> {
    if (this.ocupado()) return;
    const desactivar = tela.activa === 'Y';
    const accion = desactivar ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Querés ${accion} la tela «${tela.nombre}»?`)) return;

    this.cambiandoEstado.set(tela.idTela);
    this.errorListado.set('');
    this.aviso.set('');
    try {
      if (desactivar) {
        await this.servicio.desactivar(tela.idTela);
        this.actualizarTela({ ...tela, activa: 'N' });
      } else {
        this.actualizarTela(await this.servicio.activar(tela.idTela));
      }
      this.aviso.set(desactivar ? 'La tela se desactivó.' : 'La tela se activó.');
    } catch (error) {
      this.errorListado.set(
        this.obtenerError(error, 'No pudimos cambiar el estado de la tela. Intentá nuevamente.'),
      );
    } finally {
      this.cambiandoEstado.set(null);
    }
  }

  private actualizarTela(tela: Tela): void {
    this.telas.update((telas) => [
      ...telas.filter((actual) => actual.idTela !== tela.idTela),
      tela,
    ]);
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
