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
    {
      idTela: 1,
      nombre: 'Jersey',
      unidadMedida: 'M',
      anchoReferenciaCm: 150,
      activa: 'Y',
      uso: 'principal',
      factorConversion: 0.25,
      unidadConversion: 'kg/m',
      fechaAlta: '2026-12-27T12:00:00Z',
      autorAlta: { id: 2, loginName: 'admin' },
      informacionCompleta: true,
      camposPendientes: [],
    },
    {
      idTela: 2,
      nombre: 'Frisa',
      unidadMedida: 'KG',
      anchoReferenciaCm: null,
      activa: 'N',
      uso: 'complemento',
      factorConversion: 3,
      unidadConversion: 'm/kg',
      fechaAlta: null,
      autorAlta: null,
      informacionCompleta: true,
      camposPendientes: [],
    },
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
    vi.spyOn(dialogo, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 500, 500));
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
    return [...pantalla.querySelectorAll('.lista-telas > li')].map(
      (fila) => fila.textContent ?? '',
    );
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
    escribir('#uso-tela', 'principal', 'change');
    escribir('#conversion-tela', '0.25');
    guardar();
    guardar();
    const peticion = controladorHttp.expectOne(ruta);
    expect(peticion.request.body).toEqual({
      nombre: 'Algodón',
      unidadMedida: 'M',
      anchoReferenciaCm: null,
      uso: 'principal',
      factorConversion: 0.25,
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
    escribir('#uso-tela', 'principal', 'change');
    escribir('#conversion-tela', '0.25');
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
    expect(pantalla.querySelector('dialog > form button[type="submit"]')).toBeNull();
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
      uso: 'complemento',
      factorConversion: 3,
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
    expect(pantalla.querySelector('dialog > form button[type="submit"]')).toBeNull();
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    controladorHttp.expectNone(`${ruta}/2/colores`);
    controladorHttp.expectNone(`${entorno.urlApi}/colores`);
  });

  it('conserva la gestión de colores existentes y carga el catálogo para el alta conjunta', async () => {
    await cargarListado();
    permisos.set([
      PERMISOS_TELAS.consultar,
      PERMISOS_TELAS.crear,
      PERMISOS_COLORES.consultar,
      PERMISOS_TELAS.asignarColor,
    ]);
    componente.detectChanges();
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await Promise.resolve();
    componente.detectChanges();
    controladorHttp.expectOne(`${ruta}/2/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    controladorHttp.expectNone(`${entorno.urlApi}/colores`);
    await Promise.resolve();
    await Promise.resolve();
    await esperarRespuesta();
    expect(pantalla.querySelector('app-tela-colores')?.textContent).toContain('Azul');
    expect(pantalla.querySelector('app-tela-colores')?.textContent).not.toContain('Asignar color');
    expect(pantalla.querySelector('app-tela-colores select')).toBeNull();
    pulsar('Cerrar');
    pulsar('Editar');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await Promise.resolve();
    componente.detectChanges();
    controladorHttp.expectOne(`${ruta}/2/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await esperarRespuesta();
    expect(pantalla.querySelector('app-tela-colores')?.textContent).toContain('Asignar color');
    expect(pantalla.querySelector('fieldset')!.disabled).toBe(true);
    expect(pantalla.querySelector('dialog > form button[type="submit"]')).toBeNull();
    pulsar('Cancelar');
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    pulsar('Nueva tela');
    expect(pantalla.querySelector('app-tela-colores')).toBeNull();
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await esperarRespuesta();
    expect(pantalla.querySelector('#color-alta')).not.toBeNull();
  });

  it('no envía el formulario si se pierde el permiso mientras está abierto', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Algodón');
    permisos.set(['telas:consultar']);
    componente.detectChanges();
    guardar();
    expect(pantalla.querySelector('dialog > form button[type="submit"]')).toBeNull();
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

  it('exige uso y conversión en altas sin inventar valores', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Nueva');
    guardar();
    expect(pantalla.textContent).toContain('Seleccioná el uso');
    expect(pantalla.textContent).toContain('conversión positiva');
    controladorHttp.expectNone((p) => p.method === 'POST');
  });

  it.each(['0', '-1', '1000000000', '1.1234567'])(
    'rechaza el factor inválido %s',
    async (factor) => {
      await cargarListado();
      pulsar('Nueva tela');
      escribir('#nombre-tela', 'Nueva');
      escribir('#uso-tela', 'ambas', 'change');
      escribir('#conversion-tela', factor);
      guardar();
      expect(pantalla.textContent).toContain('9 enteros y 6 decimales');
      controladorHttp.expectNone((p) => p.method === 'POST');
    },
  );

  it('cambia la etiqueta de conversión y descarta el factor al cambiar de unidad', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#conversion-tela', '0.25');
    expect(pantalla.querySelector('label[for="conversion-tela"]')?.textContent).toContain('kg/m');
    escribir('#unidad-tela', 'KG', 'change');
    expect(pantalla.querySelector('label[for="conversion-tela"]')?.textContent).toContain('m/kg');
    expect(pantalla.querySelector<HTMLInputElement>('#conversion-tela')!.value).toBe('');
  });

  it('combina uso, estado y búsqueda y omite uso al seleccionar Todas', async () => {
    await cargarListado();
    escribir('#uso-filtro', 'principal', 'change');
    escribir('#estado-tela', 'Y', 'change');
    escribir('#buscar-tela', 'Jersey');
    pulsar('Buscar');
    const consulta = controladorHttp.expectOne((p) => p.url === ruta);
    expect(consulta.request.params.get('uso')).toBe('principal');
    expect(consulta.request.params.get('activa')).toBe('Y');
    expect(consulta.request.params.get('buscar')).toBe('Jersey');
    consulta.flush([]);
    await esperarRespuesta();
    expect(pantalla.textContent).toContain('No hay telas que coincidan');
    escribir('#uso-filtro', 'todas', 'change');
    pulsar('Buscar');
    const todas = controladorHttp.expectOne((p) => p.url === ruta);
    expect(todas.request.params.has('uso')).toBe(false);
    todas.flush([]);
    await esperarRespuesta();
  });

  it('permite completar progresivamente una tela anterior y conserva los null desconocidos', async () => {
    const anterior: Tela = {
      ...telas[1],
      uso: null,
      factorConversion: null,
      informacionCompleta: false,
      camposPendientes: ['uso', 'factorConversion'],
    };
    await cargarListado([anterior]);
    pulsar('Editar');
    controladorHttp.expectOne(`${ruta}/2`).flush(anterior);
    await esperarRespuesta();
    expect(pantalla.textContent).toContain('datos pendientes');
    escribir('#uso-tela', 'principal', 'change');
    guardar();
    const cambio = controladorHttp.expectOne(`${ruta}/2`);
    expect(cambio.request.body.factorConversion).toBeNull();
    expect(cambio.request.body.uso).toBe('principal');
    cambio.flush({ ...anterior, uso: 'principal', camposPendientes: ['factorConversion'] });
    await Promise.resolve();
    controladorHttp.expectOne(ruta).flush([anterior]);
    await esperarRespuesta();
  });

  it('muestra la falta de conversión y autoría sin habilitar cálculos', async () => {
    const anterior: Tela = {
      ...telas[1],
      uso: null,
      factorConversion: null,
      informacionCompleta: false,
      camposPendientes: ['uso', 'factorConversion'],
    };
    await cargarListado([anterior]);
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(anterior);
    await esperarRespuesta();
    expect(pantalla.querySelector('.autoria')?.textContent).toContain('Sin información');
    expect(pantalla.querySelector('.conversion-consulta button')?.hasAttribute('disabled')).toBe(
      true,
    );
    expect(pantalla.textContent).toContain('primero completá la conversión');
    controladorHttp.expectNone(`${ruta}/2/conversion`);
  });

  it('consulta la conversión en la API, descarta resultados anteriores y muestra el factor actualizado', async () => {
    await cargarListado();
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    escribir('#kilogramos-conversion', '10');
    pulsar('Calcular metros');
    const calculo = controladorHttp.expectOne(`${ruta}/2/conversion`);
    expect(calculo.request.body).toEqual({ kilogramos: 10 });
    calculo.flush({
      idTela: 2,
      kilogramos: 10,
      metros: 30,
      factorConversion: 3,
      unidadConversion: 'm/kg',
    });
    await esperarRespuesta();
    expect(pantalla.querySelector('.conversion-consulta [role="status"]')?.textContent).toContain(
      '30 m',
    );
    escribir('#kilogramos-conversion', '10');
    expect(pantalla.querySelector('.conversion-consulta [role="status"]')).toBeNull();
    pulsar('Calcular metros');
    controladorHttp.expectOne(`${ruta}/2/conversion`).flush({
      idTela: 2,
      kilogramos: 10,
      metros: 40,
      factorConversion: 4,
      unidadConversion: 'm/kg',
    });
    await esperarRespuesta();
    expect(pantalla.querySelector('.conversion-consulta [role="status"]')?.textContent).toContain(
      '40 m',
    );
    expect(pantalla.querySelector<HTMLInputElement>('#conversion-tela')!.value).toBe('4');
    pulsar('Cerrar');
    expect(filas()[0]).toContain('4 m/kg');
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush({ ...telas[1], factorConversion: 4 });
    await esperarRespuesta();
    expect(pantalla.querySelector('.conversion-consulta [role="status"]')).toBeNull();
  });

  it.each([400, 401, 403, 404, 409])(
    'conserva datos y colores del alta ante un error %s y permite reintentar',
    async (estado) => {
      await cargarListado();
      permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
      componente.detectChanges();
      pulsar('Nueva tela');
      controladorHttp
        .expectOne(`${entorno.urlApi}/colores`)
        .flush([{ idColor: 1, nombre: 'Azul' }]);
      await esperarRespuesta();
      escribir('#nombre-tela', 'Tela nueva');
      escribir('#uso-tela', 'ambas', 'change');
      escribir('#conversion-tela', '0.123456');
      escribir('#color-alta', '1', 'change');
      pulsar('Agregar color existente');
      escribir('#nombre-color-alta', 'Rojo');
      pulsar('Agregar nuevo color');
      controladorHttp.expectNone((p) => p.method === 'POST');
      guardar();
      guardar();
      const peticion = controladorHttp.expectOne(ruta);
      const cuerpo = {
        nombre: 'Tela nueva',
        unidadMedida: 'M',
        anchoReferenciaCm: null,
        uso: 'ambas',
        factorConversion: 0.123456,
        colores: [{ idColor: 1 }, { nombre: 'Rojo' }],
      };
      expect(peticion.request.body).toEqual(cuerpo);
      peticion.flush({ message: 'detalle interno' }, { status: estado, statusText: 'Error' });
      await esperarRespuesta();
      expect(pantalla.querySelector('dialog')!.open).toBe(true);
      expect(pantalla.querySelector<HTMLInputElement>('#nombre-tela')!.value).toBe('Tela nueva');
      expect(pantalla.querySelectorAll('.seleccion-colores li')).toHaveLength(2);
      expect(pantalla.querySelector('dialog')!.textContent).not.toContain('detalle interno');
      guardar();
      const reintento = controladorHttp.expectOne(ruta);
      expect(reintento.request.body).toEqual(cuerpo);
      reintento.flush({ ...telas[0], idTela: 3 });
      await Promise.resolve();
      controladorHttp.expectOne(ruta).flush(telas);
      await esperarRespuesta();
    },
  );

  it('evita colores repetidos y conserva la selección al actualizar el catálogo', async () => {
    await cargarListado();
    permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
    componente.detectChanges();
    pulsar('Nueva tela');
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await esperarRespuesta();
    escribir('#color-alta', '1', 'change');
    pulsar('Agregar color existente');
    escribir('#color-alta', '1', 'change');
    pulsar('Agregar color existente');
    expect(pantalla.querySelectorAll('.seleccion-colores li')).toHaveLength(1);
    expect(pantalla.textContent).toContain('ya está seleccionado');
    pulsar('Actualizar catálogo');
    controladorHttp
      .expectOne(`${entorno.urlApi}/colores`)
      .flush({}, { status: 500, statusText: 'Error' });
    await esperarRespuesta();
    expect(pantalla.querySelectorAll('.seleccion-colores li')).toHaveLength(1);
    pulsar('Actualizar catálogo');
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await esperarRespuesta();
    expect(pantalla.querySelectorAll('.seleccion-colores li')).toHaveLength(1);
  });

  it('respeta permisos específicos al seleccionar colores y al confirmar el alta', async () => {
    await cargarListado();
    permisos.set([PERMISOS_TELAS.consultar, PERMISOS_TELAS.crear, PERMISOS_COLORES.crear]);
    componente.detectChanges();
    pulsar('Nueva tela');
    expect(pantalla.querySelector('#nombre-color-alta')).toBeNull();
    expect(pantalla.querySelector('#color-alta')).toBeNull();
    pulsar('Cancelar');
    permisos.update((p) => [...p, PERMISOS_TELAS.asignarColor]);
    componente.detectChanges();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Nueva');
    escribir('#uso-tela', 'principal', 'change');
    escribir('#conversion-tela', '3');
    escribir('#nombre-color-alta', 'Rojo');
    pulsar('Agregar nuevo color');
    permisos.set([PERMISOS_TELAS.consultar, PERMISOS_TELAS.crear]);
    componente.detectChanges();
    guardar();
    expect(pantalla.textContent).toContain('No tenés permisos para guardar los colores');
    controladorHttp.expectNone((p) => p.method === 'POST');
    pulsar('Retirar');
    guardar();
    const alta = controladorHttp.expectOne(ruta);
    expect(alta.request.body.colores).toBeUndefined();
    alta.flush(telas[0]);
    await Promise.resolve();
    controladorHttp.expectOne(ruta).flush(telas);
    await esperarRespuesta();
  });

  it('muestra la autoría conocida devuelta por la API', async () => {
    await cargarListado();
    pantalla.querySelector<HTMLButtonElement>('[aria-label="Ver Jersey"]')!.click();
    controladorHttp.expectOne(`${ruta}/1`).flush(telas[0]);
    await esperarRespuesta();
    expect(pantalla.querySelector('.autoria')?.textContent).toContain('admin');
    expect(pantalla.querySelector('.autoria')?.textContent).toContain('27/12/2026');
  });

  function pulsarFondo(): void {
    const dialogo = pantalla.querySelector('dialog')!;
    for (const tipo of ['pointerdown', 'click']) {
      dialogo.dispatchEvent(new MouseEvent(tipo, { bubbles: true, clientX: 50, clientY: 50 }));
    }
    componente.detectChanges();
  }

  function intentarCerrar(via: string): Event | undefined {
    const dialogo = pantalla.querySelector('dialog')!;
    if (via === 'Escape') {
      const evento = new Event('cancel', { cancelable: true });
      dialogo.dispatchEvent(evento);
      componente.detectChanges();
      return evento;
    }
    if (via === 'fondo') pulsarFondo();
    else if (via === 'X') {
      dialogo.querySelector<HTMLButtonElement>('.cerrar')!.click();
      componente.detectChanges();
    } else pulsar('Cancelar');
    return undefined;
  }

  it.each(['X', 'Cancelar', 'Escape', 'fondo'])(
    'confirma los cambios pendientes antes de cerrar con %s y conserva los datos si se cancela',
    async (via) => {
      await cargarListado();
      pulsar('Nueva tela');
      escribir('#nombre-tela', 'Borrador');
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const evento = intentarCerrar(via);
      expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('Hay cambios sin guardar'));
      if (evento) expect(evento.defaultPrevented).toBe(true);
      expect(pantalla.querySelector('dialog')!.open).toBe(true);
      expect(pantalla.querySelector<HTMLInputElement>('#nombre-tela')!.value).toBe('Borrador');
      confirmar.mockReturnValue(true);
      intentarCerrar(via);
      expect(pantalla.querySelector('dialog')!.open).toBe(false);
      controladorHttp.expectNone((p) => p.method !== 'GET');
      pulsar('Nueva tela');
      expect(pantalla.querySelector<HTMLInputElement>('#nombre-tela')!.value).toBe('');
    },
  );

  it('distingue el fondo del interior y no cierra al arrastrar desde el modal hacia afuera', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    const dialogo = pantalla.querySelector('dialog')!;
    const confirmar = vi.spyOn(window, 'confirm');
    for (const tipo of ['pointerdown', 'click']) {
      dialogo.dispatchEvent(new MouseEvent(tipo, { bubbles: true, clientX: 110, clientY: 110 }));
    }
    expect(dialogo.open).toBe(true);
    pantalla
      .querySelector('#nombre-tela')!
      .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 200 }));
    dialogo.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 }));
    expect(dialogo.open).toBe(true);
    pulsarFondo();
    expect(dialogo.open).toBe(false);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('no avisa si se restaura el valor original ni en una consulta auxiliar de Ver', async () => {
    await cargarListado();
    const confirmar = vi.spyOn(window, 'confirm');
    pulsar('Editar');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    escribir('#nombre-tela', 'Otro nombre');
    escribir('#nombre-tela', 'Frisa');
    pulsar('Cancelar');
    expect(pantalla.querySelector('dialog')!.open).toBe(false);
    pulsar('Ver');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await esperarRespuesta();
    escribir('#kilogramos-conversion', '100');
    pulsarFondo();
    expect(pantalla.querySelector('dialog')!.open).toBe(false);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it.each(['nombre', 'selección', 'agregado'])(
    'considera pendiente el color del alta: %s',
    async (caso) => {
      await cargarListado();
      permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
      componente.detectChanges();
      pulsar('Nueva tela');
      controladorHttp
        .expectOne(`${entorno.urlApi}/colores`)
        .flush([{ idColor: 1, nombre: 'Azul' }]);
      await esperarRespuesta();
      if (caso === 'nombre') escribir('#nombre-color-alta', 'Verde');
      else {
        escribir('#color-alta', '1', 'change');
        if (caso === 'agregado') pulsar('Agregar color existente');
      }
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
      pulsarFondo();
      expect(confirmar).toHaveBeenCalledOnce();
      expect(pantalla.querySelector('dialog')!.open).toBe(true);
      controladorHttp.expectNone((p) => p.method !== 'GET');
    },
  );

  it('protege el nombre de color pendiente sin advertir por las asociaciones ya guardadas', async () => {
    await cargarListado();
    permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
    componente.detectChanges();
    pulsar('Editar');
    controladorHttp.expectOne(`${ruta}/2`).flush(telas[1]);
    await Promise.resolve();
    componente.detectChanges();
    controladorHttp.expectOne(`${ruta}/2/colores`).flush([]);
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([{ idColor: 1, nombre: 'Azul' }]);
    await esperarRespuesta();
    escribir('#nuevo-color', 'Verde');
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    pulsar('Cancelar');
    expect(confirmar).toHaveBeenCalledOnce();
    expect(pantalla.querySelector('dialog')!.open).toBe(true);
    escribir('#nuevo-color', '');
    escribir('#color-catalogo', '1', 'change');
    pulsar('Asignar color');
    const asignacion = controladorHttp.expectOne(`${ruta}/2/colores/1`);
    const escape = intentarCerrar('Escape');
    pulsarFondo();
    expect(escape!.defaultPrevented).toBe(true);
    expect(confirmar).toHaveBeenCalledOnce();
    expect(pantalla.querySelector('dialog')!.open).toBe(true);
    asignacion.flush({ idColor: 1, nombre: 'Azul' });
    await esperarRespuesta();
    pulsar('Cancelar');
    expect(pantalla.querySelector('dialog')!.open).toBe(false);
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('bloquea Escape y el clic exterior durante el guardado y cierra sin confirmar tras guardar', async () => {
    await cargarListado();
    pulsar('Nueva tela');
    escribir('#nombre-tela', 'Nueva');
    escribir('#uso-tela', 'principal', 'change');
    escribir('#conversion-tela', '2');
    const confirmar = vi.spyOn(window, 'confirm');
    guardar();
    const alta = controladorHttp.expectOne(ruta);
    intentarCerrar('Escape');
    pulsarFondo();
    expect(pantalla.querySelector('dialog')!.open).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
    alta.flush(telas[0]);
    await Promise.resolve();
    controladorHttp.expectOne(ruta).flush(telas);
    await esperarRespuesta();
    expect(pantalla.querySelector('dialog')!.open).toBe(false);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('ignora un catálogo tardío de un formulario ya cerrado', async () => {
    await cargarListado();
    permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
    componente.detectChanges();
    pulsar('Nueva tela');
    const anterior = controladorHttp.expectOne(`${entorno.urlApi}/colores`);
    pulsar('Cancelar');
    pulsar('Nueva tela');
    controladorHttp
      .expectOne(`${entorno.urlApi}/colores`)
      .flush([{ idColor: 2, nombre: 'Nuevo catálogo' }]);
    await esperarRespuesta();
    anterior.flush([{ idColor: 1, nombre: 'Catálogo anterior' }]);
    await esperarRespuesta();
    expect(pantalla.querySelector('#color-alta')?.textContent).toContain('Nuevo catálogo');
    expect(pantalla.querySelector('#color-alta')?.textContent).not.toContain('Catálogo anterior');
    expect(
      pantalla.querySelector<HTMLButtonElement>('dialog > form button[type="submit"]')!.disabled,
    ).toBe(false);
  });
});
