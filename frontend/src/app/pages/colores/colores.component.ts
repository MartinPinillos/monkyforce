import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES } from '../../core/auth/permisos';
import { Color } from '../telas/color';
import { ColoresService } from '../telas/colores.service';

const validarNombre: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() && [...control.value].length <= 40
    ? null
    : { nombre: true };

@Component({
  selector: 'app-colores',
  imports: [ReactiveFormsModule],
  templateUrl: './colores.component.html',
  styleUrl: './colores.component.css',
})
export class ColoresComponent implements OnInit {
  private readonly servicio = inject(ColoresService);
  private readonly sesion = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly nombre = viewChild<ElementRef<HTMLInputElement>>('nombre');
  protected readonly colores = signal<Color[]>([]);
  protected readonly busqueda = signal('');
  protected readonly seleccionado = signal<Color | null>(null);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly eliminando = signal<number | null>(null);
  protected readonly errorListado = signal('');
  protected readonly errorFormulario = signal('');
  protected readonly aviso = signal('');
  protected readonly ocupado = computed(
    () => this.cargando() || this.guardando() || this.eliminando() !== null,
  );
  protected readonly puedeConsultar = computed(() =>
    this.sesion.tienePermisos([PERMISOS_COLORES.consultar]),
  );
  protected readonly puedeCrear = computed(() => this.permitido(PERMISOS_COLORES.crear));
  protected readonly puedeModificar = computed(() => this.permitido(PERMISOS_COLORES.modificar));
  protected readonly puedeEliminar = computed(() => this.permitido(PERMISOS_COLORES.eliminar));
  protected readonly puedeGuardar = computed(() =>
    this.seleccionado() ? this.puedeModificar() : this.puedeCrear(),
  );
  protected readonly visibles = computed(() => {
    const buscar = this.busqueda().trim().toLocaleLowerCase('es');
    return [...this.colores()]
      .filter((color) => color.nombre.toLocaleLowerCase('es').includes(buscar))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  });
  protected readonly formulario = this.fb.nonNullable.group({ nombre: ['', validarNombre] });

  ngOnInit(): void {
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    if (this.ocupado() || !this.puedeConsultar()) return;
    this.cargando.set(true);
    this.errorListado.set('');
    try {
      this.colores.set(await this.servicio.listar());
    } catch (error) {
      this.errorListado.set(
        this.mensajeError(error, 'No pudimos cargar los colores. Intentá nuevamente.'),
      );
    } finally {
      this.cargando.set(false);
    }
  }

  protected nuevo(): void {
    if (this.ocupado()) return;
    this.seleccionado.set(null);
    this.formulario.reset();
    this.errorFormulario.set('');
    this.nombre()?.nativeElement.focus();
  }

  protected editar(color: Color): void {
    if (this.ocupado() || !this.puedeModificar()) return;
    this.seleccionado.set(color);
    this.formulario.reset({ nombre: color.nombre });
    this.errorFormulario.set('');
    this.aviso.set('');
  }

  protected async guardar(): Promise<void> {
    if (this.ocupado() || !this.puedeGuardar()) return;
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;
    const actual = this.seleccionado();
    const nombre = this.formulario.controls.nombre.value;
    if (
      actual &&
      !window.confirm(
        `¿Renombrar «${actual.nombre}» a «${nombre}»? El cambio afectará a todas las telas que utilizan este color.`,
      )
    )
      return;
    this.guardando.set(true);
    this.errorFormulario.set('');
    this.aviso.set('');
    try {
      const color = actual
        ? await this.servicio.modificar(actual.idColor, nombre)
        : await this.servicio.crear(nombre);
      this.colores.update((colores) => [
        ...colores.filter((c) => c.idColor !== color.idColor),
        color,
      ]);
      this.seleccionado.set(null);
      this.formulario.reset();
      this.aviso.set(
        actual
          ? 'El color se actualizó en todas las telas que lo utilizan.'
          : 'El color se creó. Ya podés asignarlo desde Telas.',
      );
    } catch (error) {
      this.errorFormulario.set(
        this.mensajeError(
          error,
          'No pudimos guardar el color. Intentá nuevamente.',
          'Ya existe un color con ese nombre.',
        ),
      );
    } finally {
      this.guardando.set(false);
    }
  }

  protected async eliminar(color: Color): Promise<void> {
    if (this.ocupado() || !this.puedeEliminar()) return;
    if (
      !window.confirm(
        `¿Eliminar «${color.nombre}»? Solo se puede eliminar si ninguna tela u otro registro lo utiliza.`,
      )
    )
      return;
    this.eliminando.set(color.idColor);
    this.errorListado.set('');
    this.aviso.set('');
    try {
      await this.servicio.eliminar(color.idColor);
      this.colores.update((colores) => colores.filter((c) => c.idColor !== color.idColor));
      if (this.seleccionado()?.idColor === color.idColor) {
        this.seleccionado.set(null);
        this.formulario.reset();
        this.errorFormulario.set('');
      }
      this.aviso.set('El color se eliminó.');
    } catch (error) {
      this.errorListado.set(
        this.mensajeError(
          error,
          'No pudimos eliminar el color. Intentá nuevamente.',
          'El color está en uso y no se puede eliminar. Revisá sus asociaciones.',
        ),
      );
    } finally {
      this.eliminando.set(null);
    }
  }

  private permitido(permiso: string): boolean {
    return this.puedeConsultar() && this.sesion.tienePermisos([permiso]);
  }

  private mensajeError(error: unknown, alternativa: string, conflicto = alternativa): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400)
        return 'Revisá el nombre: es obligatorio y admite hasta 40 caracteres.';
      if (error.status === 401) return 'Tu sesión venció. Volvé a ingresar.';
      if (error.status === 403) return 'No tenés permisos para realizar esta operación.';
      if (error.status === 404) return 'El color ya no está disponible. Actualizá el listado.';
      if (error.status === 409) return conflicto;
    }
    return alternativa;
  }
}
