import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { entorno } from '../../../environments/environment';
import { Tela } from './tela';
import { TelasComponent } from './telas.component';

describe('TelasComponent', () => {
  let componente: ComponentFixture<TelasComponent>;
  let controladorHttp: HttpTestingController;
  let pantalla: HTMLElement;
  const ruta = `${entorno.urlApi}/telas`;
  const telas: Tela[] = [
    { idTela: 1, nombre: 'Jersey', unidadMedida: 'M', anchoReferenciaCm: 150, activa: 'Y' },
    { idTela: 2, nombre: 'Frisa', unidadMedida: 'KG', anchoReferenciaCm: null, activa: 'N' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TelasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    componente.detectChanges();
  }

  function filas(): string[] {
    return [...pantalla.querySelectorAll('tbody tr')].map((fila) => fila.textContent ?? '');
  }

  it('muestra carga, ordena las telas y combina búsqueda con estado', async () => {
    expect(pantalla.textContent).toContain('Cargando telas');
    await cargarListado();
    expect(filas()[0]).toContain('Frisa');
    expect(filas()).toHaveLength(2);
    escribir('#buscar-tela', ' JER ');
    expect(filas()).toHaveLength(1);
    expect(filas()[0]).toContain('Jersey');
    escribir('#estado-tela', 'N', 'change');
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
    await esperarRespuesta();
    expect(filas()).toHaveLength(2);
    expect(filas()[1]).toContain('Inactiva');
    // La primera fila es Frisa, que ya estaba inactiva.
    pantalla.querySelector<HTMLButtonElement>('[aria-label="Activar Jersey"]')!.click();
    const peticionAlta = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionAlta.request.body).toEqual({ activa: 'Y' });
    peticionAlta.flush(telas[0]);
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
});
