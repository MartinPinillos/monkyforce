import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';
import { Color } from './color';
import { ColoresService } from './colores.service';

@Component({
  selector: 'app-tela-colores',
  templateUrl: './tela-colores.component.html',
  styleUrl: './tela-colores.component.css',
})
export class TelaColoresComponent implements OnInit {
  readonly idTela = input.required<number>();
  readonly bloqueado = input(false);
  private readonly servicio = inject(ColoresService);
  private readonly sesion = inject(AuthService);

  protected readonly asociados = signal<Color[]>([]);
  protected readonly catalogo = signal<Color[]>([]);
  protected readonly seleccionado = signal<number | null>(null);
  protected readonly nombreNuevo = signal('');
  protected readonly nombreEdicion = signal('');
  protected readonly editando = signal(false);
  protected readonly error = signal('');
  protected readonly aviso = signal('');
  protected readonly asociacionesCargadas = signal(false);
  protected readonly catalogoCargado = signal(false);
  private readonly trabajando = signal(false);
  readonly ocupado = this.trabajando.asReadonly();
  protected readonly deshabilitado = computed(() => this.ocupado() || this.bloqueado());
  private readonly puedeConsultar = computed(() =>
    this.sesion.tienePermisos([PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar]),
  );
  protected readonly puedeCrear = computed(() => this.permitido(PERMISOS_COLORES.crear));
  protected readonly puedeModificar = computed(() => this.permitido(PERMISOS_COLORES.modificar));
  protected readonly puedeEliminar = computed(() => this.permitido(PERMISOS_COLORES.eliminar));
  protected readonly puedeAsignar = computed(() => this.permitido(PERMISOS_TELAS.asignarColor));
  protected readonly puedeQuitar = computed(() => this.permitido(PERMISOS_TELAS.quitarColor));
  protected readonly colorActual = computed(() =>
    this.catalogo().find((color) => color.idColor === this.seleccionado()),
  );
  protected readonly yaAsignado = computed(() =>
    this.asociados().some((color) => color.idColor === this.seleccionado()),
  );
  protected readonly asociadosOrdenados = computed(() => this.ordenar(this.asociados()));
  protected readonly catalogoOrdenado = computed(() => this.ordenar(this.catalogo()));

  ngOnInit(): void {
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    if (this.deshabilitado() || !this.puedeConsultar()) return;
    this.trabajando.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      const [asociados, catalogo] = await Promise.allSettled([
        this.servicio.listarPorTela(this.idTela()),
        this.servicio.listar(),
      ]);
      this.asociacionesCargadas.set(asociados.status === 'fulfilled');
      this.catalogoCargado.set(catalogo.status === 'fulfilled');
      if (asociados.status === 'fulfilled') this.asociados.set(asociados.value);
      if (catalogo.status === 'fulfilled') {
        this.catalogo.set(catalogo.value);
        if (!this.colorActual()) this.seleccionar(null);
      }
      const errores = [];
      if (asociados.status === 'rejected')
        errores.push(
          this.mensajeError(asociados.reason, 'No pudimos consultar los colores de la tela.'),
        );
      if (catalogo.status === 'rejected')
        errores.push(this.mensajeError(catalogo.reason, 'No pudimos consultar el catálogo.'));
      this.error.set([...new Set(errores)].join(' '));
    } finally {
      this.trabajando.set(false);
    }
  }

  protected seleccionar(id: number | null): void {
    this.seleccionado.set(id);
    this.editando.set(false);
    this.nombreEdicion.set('');
  }

  protected async crear(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.deshabilitado() || !this.puedeCrear() || !this.catalogoCargado()) return;
    const nombre = this.nombreNuevo().trim();
    if (!this.validarNombre(nombre)) return;
    await this.operar(
      async () => {
        const color = await this.servicio.crear(nombre);
        this.actualizarColor(color);
        this.nombreNuevo.set('');
        this.seleccionar(color.idColor);
      },
      'Color creado en el catálogo. Podés asignarlo a esta tela.',
      'Ya existe un color con ese nombre.',
    );
  }

  protected iniciarEdicion(): void {
    const color = this.colorActual();
    if (!color || !this.puedeModificar() || this.deshabilitado()) return;
    this.nombreEdicion.set(color.nombre);
    this.editando.set(true);
  }

  protected async renombrar(evento: Event): Promise<void> {
    evento.preventDefault();
    const color = this.colorActual();
    if (
      !color ||
      !this.editando() ||
      this.deshabilitado() ||
      !this.puedeModificar() ||
      !this.catalogoCargado()
    )
      return;
    const nombre = this.nombreEdicion().trim();
    if (!this.validarNombre(nombre)) return;
    if (
      !window.confirm(
        `¿Renombrar «${color.nombre}» a «${nombre}» en el catálogo compartido? El cambio afectará a todas las telas que lo utilizan.`,
      )
    )
      return;
    await this.operar(
      async () => {
        this.actualizarColor(await this.servicio.modificar(color.idColor, nombre));
        this.editando.set(false);
      },
      'Color actualizado en el catálogo compartido.',
      'Ya existe un color con ese nombre.',
    );
  }

  protected async eliminar(): Promise<void> {
    const color = this.colorActual();
    if (!color || this.deshabilitado() || !this.puedeEliminar() || !this.catalogoCargado()) return;
    if (
      !window.confirm(
        `¿Eliminar «${color.nombre}» del catálogo compartido? Solo se puede eliminar si ninguna tela u otro registro lo utiliza.`,
      )
    )
      return;
    await this.operar(
      async () => {
        await this.servicio.eliminar(color.idColor);
        this.catalogo.update((colores) => colores.filter((item) => item.idColor !== color.idColor));
        this.seleccionar(null);
      },
      'Color eliminado del catálogo.',
      'No se puede eliminar el color porque está asociado o tiene referencias existentes.',
    );
  }

  protected async asignar(): Promise<void> {
    const color = this.colorActual();
    if (
      !color ||
      this.deshabilitado() ||
      !this.puedeAsignar() ||
      !this.asociacionesCargadas() ||
      !this.catalogoCargado() ||
      this.yaAsignado()
    )
      return;
    await this.operar(
      async () => {
        const asignado = await this.servicio.asignar(this.idTela(), color.idColor);
        this.actualizarColor(asignado);
        this.asociados.update((colores) => [
          ...colores.filter((item) => item.idColor !== asignado.idColor),
          asignado,
        ]);
      },
      'Color asignado a la tela.',
      'El color ya está asociado o existe un conflicto. Actualizá los colores.',
    );
  }

  protected async quitar(color: Color): Promise<void> {
    if (
      this.deshabilitado() ||
      !this.puedeQuitar() ||
      !this.asociacionesCargadas() ||
      !this.asociados().some((item) => item.idColor === color.idColor)
    )
      return;
    if (
      !window.confirm(
        `¿Quitar «${color.nombre}» de esta tela? El color seguirá disponible en el catálogo.`,
      )
    )
      return;
    await this.operar(
      async () => {
        await this.servicio.quitar(this.idTela(), color.idColor);
        this.asociados.update((colores) =>
          colores.filter((item) => item.idColor !== color.idColor),
        );
      },
      'Color retirado de la tela.',
      'No se puede retirar la asociación porque tiene referencias existentes.',
    );
  }

  private permitido(permiso: string): boolean {
    return this.puedeConsultar() && this.sesion.tienePermisos([permiso]);
  }

  private ordenar(colores: Color[]): Color[] {
    return [...colores].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  private actualizarColor(color: Color): void {
    this.catalogo.update((colores) => [
      ...colores.filter((item) => item.idColor !== color.idColor),
      color,
    ]);
    this.asociados.update((colores) =>
      colores.map((item) => (item.idColor === color.idColor ? color : item)),
    );
  }

  private validarNombre(nombre: string): boolean {
    if (nombre && [...nombre].length <= 40) return true;
    this.aviso.set('');
    this.error.set('Ingresá un nombre de hasta 40 caracteres.');
    return false;
  }

  private async operar(
    accion: () => Promise<void>,
    exito: string,
    conflicto: string,
  ): Promise<void> {
    this.trabajando.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      await accion();
      this.aviso.set(exito);
    } catch (error) {
      this.error.set(
        this.mensajeError(
          error,
          'No pudimos completar la operación. Intentá nuevamente.',
          conflicto,
        ),
      );
    } finally {
      this.trabajando.set(false);
    }
  }

  private mensajeError(error: unknown, alternativa: string, conflicto = alternativa): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 400) return 'Revisá los datos ingresados.';
      if (error.status === 401) return 'Tu sesión venció. Volvé a ingresar.';
      if (error.status === 403) return 'No tenés permisos para realizar esta operación.';
      if (error.status === 404) return 'El registro ya no está disponible. Actualizá los colores.';
      if (error.status === 409) return conflicto;
    }
    return alternativa;
  }
}
