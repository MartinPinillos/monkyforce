import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { entorno } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';
import { Tela } from './tela';
import { TelasComponent } from './telas.component';

describe('TelasComponent', () => {
  let componente: ComponentFixture<TelasComponent>;
  let controladorHttp: HttpTestingController;
  let pantalla: HTMLElement;
  const ruta = `${entorno.urlApi}/telas`;
  const permisos = signal<string[]>([]);
  const telas: Tela[] = [
    { idTela: 1, nombre: 'Jersey', unidadMedida: 'M', anchoReferenciaCm: 150, activa: 'Y' },
    { idTela: 2, nombre: 'Frisa', unidadMedida: 'KG', anchoReferenciaCm: null, activa: 'N' },
  ];

  beforeEach(async () => {
    permisos.set(Object.values(PERMISOS_TELAS));
    await TestBed.configureTestingModule({
      imports: [TelasComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            tienePermisos: (requeridos: readonly string[]) =>
              requeridos.every((permiso) => permisos().includes(permiso)),
          },
        },
      ],
    }).compileComponents();
    controladorHttp = TestBed.inject(HttpTestingController);
    componente = TestBed.createComponent(TelasComponent);
    pantalla = componente.nativeElement as HTMLElement;
    componente.detectChanges();
    const dialogo = pantalla.querySelector('dialog')!;
    dialogo.showModal = vi.fn(() => {
      dialogo.open = true;
    });
    dialogo.close = vi.fn(() => {
      dialogo.open = false;
    });
  });

  afterEach(() => {
    controladorHttp.verify();
    vi.restoreAllMocks();
  });

  async function cargarListado(datos = telas): Promise<void> {
    controladorHttp.expectOne(ruta).flush(datos);
    await esperarRespuesta();
  }

  async function esperarRespuesta(): Promise<void> {
    await Promise.resolve();
    componente.detectChanges();
    await componente.whenStable();
    componente.detectChanges();
  }

  function pulsar(texto: string): void {
    const boton = [...pantalla.querySelectorAll<HTMLButtonElement>('button')].find(
      (actual) => actual.textContent?.trim() === texto,
    );
    expect(boton, `Botón ${texto}`).toBeTruthy();
    boton!.click();
    componente.detectChanges();
  }

  function escribir(selector: string, valor: string, evento = 'input'): void {
    const campo = pantalla.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(evento, { bubbles: true }));
    componente.detectChanges();
  }

  function guardar(): void {
    pantalla
      .querySelector('dialog form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    componente.detectChanges();
  }

  function filas(): string[] {
    return [...pantalla.querySelectorAll('tbody tr')].map((fila) => fila.textContent ?? '');
  }

  it('envía los filtros al buscar y muestra los resultados de la API', async () => {
    expect(pantalla.textContent).toContain('Cargando telas');
    await cargarListado();
    expect(filas()[0]).toContain('Frisa');
    expect(filas()).toHaveLength(2);
    escribir('#buscar-tela', ' JER ');
    escribir('#estado-tela', 'Y', 'change');
    controladorHttp.expectNone((peticion) => peticion.url === ruta);
    pulsar('Buscar');
    const consulta = controladorHttp.expectOne((peticion) => peticion.url === ruta);
    expect(consulta.request.params.get('buscar')).toBe('JER');
    expect(consulta.request.params.get('activa')).toBe('Y');
    consulta.flush([telas[0]]);
    await esperarRespuesta();
    expect(filas()).toHaveLength(1);
    expect(filas()[0]).toContain('Jersey');
    escribir('#estado-tela', 'N', 'change');
    pulsar('Buscar');
    const inactivas = controladorHttp.expectOne((peticion) => peticion.url === ruta);
    expect(inactivas.request.params.get('activa')).toBe('N');
    inactivas.flush([]);
    await esperarRespuesta();
    expect(filas()).toHaveLength(0);
    expect(pantalla.textContent).toContain('No hay telas que coincidan');
  });

  it('distingue un listado vacío de un error y permite reintentar', async () => {
    controladorHttp
      .expectOne(ruta)
      .flush({ message: 'ORA-01017' }, { status: 500, statusText: 'Error' });
    await esperarRespuesta();
    expect(pantalla.querySelector('[role="alert"]')?.textContent).toContain('No pudimos cargar');
    expect(pantalla.textContent).not.toContain('ORA-01017');
    expect(pantalla.textContent).not.toContain('Todavía no hay telas');
    pulsar('Actualizar');
    await cargarListado([]);
    expect(pantalla.textContent).toContain('Todavía no hay telas registradas');
    expect(pantalla.querySelector('[role="alert"]')).toBeNull();
  });

  it('rechaza nombres vacíos y anchos con más de tres decimales antes de guardar', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', '   ');
    guardar();
    expect(pantalla.textContent).toContain('Ingresá un nombre');
    escribir('#nombre-tela', 'Algodón');
    escribir('#ancho-tela', '150.1234');
    guardar();
    expect(pantalla.textContent).toContain('13 enteros y 3 decimales');
    controladorHttp.expectNone((peticion) => peticion.method === 'POST');
  });

  it('agrega la tela solo cuando el alta se confirma y evita envíos duplicados', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Algodón');
    guardar();
    guardar();
    const peticion = controladorHttp.expectOne(ruta);
    expect(peticion.request.body).toEqual({
      nombre: 'Algodón',
      unidadMedida: 'M',
      anchoReferenciaCm: null,
    });
    expect(filas()).toHaveLength(2);
    peticion.flush({ ...telas[0], idTela: 3, nombre: 'Algodón', anchoReferenciaCm: null });
    await Promise.resolve();
    controladorHttp
      .expectOne(ruta)
      .flush([...telas, { ...telas[0], idTela: 3, nombre: 'Algodón' }]);
    await esperarRespuesta();
    expect(filas()).toHaveLength(3);
    expect(pantalla.querySelector('dialog')!.open).toBe(false);
    expect(pantalla.textContent).toContain('La tela se registró correctamente');
  });

  it('conserva el formulario y el listado cuando la API rechaza un nombre duplicado', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Jersey');
    guardar();
    controladorHttp
      .expectOne(ruta)
      .flush({ message: 'ORA-00001' }, { status: 409, statusText: 'Conflict' });
    await esperarRespuesta();
    expect(pantalla.querySelector('dialog')!.open).toBe(true);
    expect(pantalla.querySelector<HTMLInputElement>('#nombre-tela')!.value).toBe('Jersey');
    expect(pantalla.querySelector('dialog [role="alert"]')?.textContent).toContain(
      'Revisá el nombre',
    );
    expect(pantalla.textContent).not.toContain('ORA-00001');
    expect(filas()).toHaveLength(2);
  });

  it('consulta el detalle sin permitir guardar desde esa vista', async () => {
    await cargarListado();
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    expect(pantalla.querySelector('dialog')!.textContent).toContain('Detalle de tela');
    expect(pantalla.querySelector('fieldset')!.disabled).toBe(true);
    expect(pantalla.querySelector('dialog button[type="submit"]')).toBeNull();
    expect(pantalla.querySelector<HTMLInputElement>('#nombre-tela')!.value).toBe('Frisa');
  });

  it('edita los datos sin reactivar una tela inactiva', async () => {
    await cargarListado();
    pulsar('Editar');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    escribir('#nombre-tela', 'Frisa nueva');
    escribir('#ancho-tela', '170.125');
    guardar();
    const peticion = controladorHttp.expectOne(`${ruta}/2`);
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({
      nombre: 'Frisa nueva',
      unidadMedida: 'KG',
      anchoReferenciaCm: 170.125,
    });
    peticion.flush({ ...telas[1], nombre: 'Frisa nueva', anchoReferenciaCm: 170.125 });
    await Promise.resolve();
    controladorHttp
      .expectOne(ruta)
      .flush([telas[0], { ...telas[1], nombre: 'Frisa nueva', anchoReferenciaCm: 170.125 }]);
    await esperarRespuesta();
    expect(filas()[0]).toContain('Frisa nueva');
    expect(filas()[0]).toContain('Inactiva');
  });

  it('no cambia el estado si se cancela la confirmación', async () => {
    await cargarListado();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    pulsar('Desactivar');
    expect(window.confirm).toHaveBeenCalledWith('¿Querés desactivar la tela «Jersey»?');
    controladorHttp.expectNone(`${ruta}/1`);
    expect(filas()[1]).toContain('Activa');
  });

  it('desactiva sin quitar la tela del listado y permite reactivarla', async () => {
    await cargarListado();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Desactivar');
    const peticionBaja = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionBaja.request.method).toBe('DELETE');
    peticionBaja.flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    controladorHttp.expectOne(ruta).flush([{ ...telas[0], activa: 'N' }, telas[1]]);
    await esperarRespuesta();
    expect(filas()).toHaveLength(2);
    expect(filas()[1]).toContain('Inactiva');
    // La primera fila es Frisa, que ya estaba inactiva.
    pantalla.querySelector<HTMLButtonElement>('[aria-label="Activar Jersey"]')!.click();
    const peticionAlta = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionAlta.request.body).toEqual({ activa: 'Y' });
    peticionAlta.flush(telas[0]);
    await Promise.resolve();
    controladorHttp.expectOne(ruta).flush(telas);
    await esperarRespuesta();
    expect(filas()[1]).toContain('Activa');
  });

  it('mantiene el estado anterior y muestra un error seguro si falla la operación', async () => {
    await cargarListado();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Desactivar');
    controladorHttp
      .expectOne(`${ruta}/1`)
      .flush({ message: 'detalle interno' }, { status: 403, statusText: 'Forbidden' });
    await esperarRespuesta();
    expect(filas()[1]).toContain('Activa');
    expect(pantalla.querySelector('[role="alert"]')?.textContent).toContain('No tenés permisos');
    expect(pantalla.textContent).not.toContain('detalle interno');
  });

  it.each([
    { permisos: [], crear: false, editar: false, desactivar: false, activar: false },
    {
      permisos: ['telas:consultar'],
      crear: false,
      editar: false,
      desactivar: false,
      activar: false,
    },
    {
      permisos: ['telas:consultar', 'telas:crear'],
      crear: true,
      editar: false,
      desactivar: false,
      activar: false,
    },
    {
      permisos: ['telas:consultar', 'telas:modificar'],
      crear: false,
      editar: true,
      desactivar: false,
      activar: false,
    },
    {
      permisos: ['telas:consultar', 'telas:desactivar'],
      crear: false,
      editar: false,
      desactivar: true,
      activar: false,
    },
    {
      permisos: ['telas:consultar', 'telas:reactivar'],
      crear: false,
      editar: false,
      desactivar: false,
      activar: false,
    },
    {
      permisos: ['telas:consultar', 'telas:modificar', 'telas:reactivar'],
      crear: false,
      editar: true,
      desactivar: false,
      activar: true,
    },
  ])('muestra solo las acciones permitidas para $permisos', async (caso) => {
    await cargarListado();
    permisos.set(caso.permisos);
    componente.detectChanges();
    const botones = [...pantalla.querySelectorAll('button')].map((boton) =>
      boton.textContent?.trim(),
    );
    expect(botones.includes('Nueva tela')).toBe(caso.crear);
    expect(botones.includes('Editar')).toBe(caso.editar);
    expect(botones.includes('Desactivar')).toBe(caso.desactivar);
    expect(botones.includes('Activar')).toBe(caso.activar);
    expect(botones.includes('Ver')).toBe(caso.permisos.includes('telas:consultar'));
  });

  it('permite consultar el detalle a un usuario de solo lectura', async () => {
    await cargarListado();
    permisos.set(['telas:consultar']);
    componente.detectChanges();
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    expect(pantalla.querySelector('dialog')!.open).toBe(true);
    expect(pantalla.querySelector('dialog button[type="submit"]')).toBeNull();
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    controladorHttp.expectNone(`${ruta}/2/colores`);
    controladorHttp.expectNone(`${entorno.urlApi}/colores`);
  });

  it('integra los colores de cada tela con permisos propios y no los incluye en el alta', async () => {
    await cargarListado();
    permisos.set([
      PERMISOS_TELAS.consultar, PERMISOS_TELAS.crear,
      PERMISOS_COLORES.consultar, PERMISOS_TELAS.asignarColor,
    ]);
    componente.detectChanges();
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await Promise.resolve();
    componente.detectChanges();
    controladorHttp.expectOne(`${ruta}/2/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await Promise.resolve();
    await Promise.resolve();
    await esperarRespuesta();
    expect(pantalla.querySelector('app-tela-colores')?.textContent).toContain('Azul');
    expect(pantalla.querySelector('app-tela-colores')?.textContent).toContain('Asignar color');
    pulsar('Cerrar');
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    pulsar('Nueva tela');
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    controladorHttp.expectNone(`${entorno.urlApi}/colores`);
  });

  it('no envía el formulario si se pierde el permiso mientras está abierto', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Algodón');
    permisos.set(['telas:consultar']);
    componente.detectChanges();
    guardar();
    expect(pantalla.querySelector('dialog button[type="submit"]')).toBeNull();
    controladorHttp.expectNone((peticion) => peticion.method === 'POST');
  });

  it('conserva los filtros aplicados al desactivar y retira la tela de las activas', async () => {
    await cargarListado();
    escribir('#buscar-tela', 'Jersey');
    escribir('#estado-tela', 'Y', 'change');
    pulsar('Buscar');
    controladorHttp.expectOne((peticion) => peticion.url === ruta).flush([telas[0]]);
    await esperarRespuesta();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Desactivar');
    controladorHttp.expectOne(`${ruta}/1`).flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    const recarga = controladorHttp.expectOne((peticion) => peticion.url === ruta);
    expect(recarga.request.params.get('buscar')).toBe('Jersey');
    expect(recarga.request.params.get('activa')).toBe('Y');
    recarga.flush([]);
    await esperarRespuesta();
    expect(filas()).toHaveLength(0);
    expect(pantalla.textContent).toContain('No hay telas que coincidan');
  });

  it('vuelve a consultar todas las telas al limpiar los filtros', async () => {
    await cargarListado();
    escribir('#buscar-tela', 'sin coincidencias');
    pulsar('Buscar');
    controladorHttp.expectOne((peticion) => peticion.url === ruta).flush([]);
    await esperarRespuesta();
    escribir('#buscar-tela', '');
    pantalla
      .querySelector('form.filtros')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const consulta = controladorHttp.expectOne(ruta);
    expect(consulta.request.params.keys()).toEqual([]);
    consulta.flush(telas);
    await esperarRespuesta();
    expect(filas()).toHaveLength(2);
  });
});
