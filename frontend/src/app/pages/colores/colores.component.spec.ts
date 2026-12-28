import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { entorno } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES } from '../../core/auth/permisos';
import { ColoresComponent } from './colores.component';

describe('ABM de Colores', () => {
  let fixture: ComponentFixture<ColoresComponent>;
  let http: HttpTestingController;
  let pantalla: HTMLElement;
  const permisos = signal<string[]>([]);
  const ruta = `${entorno.urlApi}/colores`;
  const azul = { idColor: 1, nombre: 'Azul' };
  const rojo = { idColor: 2, nombre: 'Rojo' };
  beforeEach(async () => {
    permisos.set(Object.values(PERMISOS_COLORES));
    await TestBed.configureTestingModule({
      imports: [ColoresComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            tienePermisos: (requeridos: string[]) =>
              requeridos.every((p) => permisos().includes(p)),
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ColoresComponent);
    pantalla = fixture.nativeElement;
    fixture.detectChanges();
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });
  async function estabilizar() {
    await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function cargar() {
    http.expectOne(ruta).flush([rojo, azul]);
    await estabilizar();
  }
  function pulsar(texto: string) {
    const boton = [...pantalla.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === texto,
    );
    expect(boton, texto).toBeTruthy();
    boton!.click();
    fixture.detectChanges();
  }
  function escribir(selector: string, valor: string) {
    const campo = pantalla.querySelector<HTMLInputElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
  function guardar() {
    pantalla
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }
  function nombres() {
    return [...pantalla.querySelectorAll('li > span')].map((e) => e.textContent);
  }

  it('lista, ordena y busca colores sin requerir permisos de telas', async () => {
    await cargar();
    expect(nombres()).toEqual(['Azul', 'Rojo']);
    escribir('#buscar-color', '  AZU  ');
    expect(nombres()).toEqual(['Azul']);
    escribir('#buscar-color', 'inexistente');
    expect(pantalla.textContent).toContain('No hay colores que coincidan');
    escribir('#buscar-color', '');
    expect(nombres()).toEqual(['Azul', 'Rojo']);
    http.expectNone(`${entorno.urlApi}/telas`);
  });

  it.each(['', '   ', 'x'.repeat(41)])(
    'rechaza el nombre inválido antes de escribir: %s',
    async (nombre) => {
      await cargar();
      escribir('#nombre-color', nombre);
      guardar();
      expect(pantalla.textContent).toContain('40 caracteres');
      http.expectNone((p) => p.method !== 'GET');
    },
  );

  it('crea un color una sola vez y actualiza el listado tras la confirmación', async () => {
    await cargar();
    escribir('#nombre-color', 'Verde');
    guardar();
    guardar();
    const alta = http.expectOne(ruta);
    expect(alta.request.body).toEqual({ nombre: 'Verde' });
    expect(nombres()).toEqual(['Azul', 'Rojo']);
    alta.flush({ idColor: 3, nombre: 'Verde' });
    await estabilizar();
    expect(nombres()).toEqual(['Azul', 'Rojo', 'Verde']);
    expect(pantalla.querySelector<HTMLInputElement>('#nombre-color')!.value).toBe('');
    http.expectNone((p) => p.url.includes('/telas/'));
  });

  it.each([400, 401, 403, 404, 409])(
    'conserva el nombre y permite reintentar después de un error %s',
    async (status) => {
      await cargar();
      escribir('#nombre-color', 'Verde');
      guardar();
      http
        .expectOne(ruta)
        .flush({ message: 'ORA-detalle interno' }, { status, statusText: 'Error' });
      await estabilizar();
      expect(pantalla.querySelector<HTMLInputElement>('#nombre-color')!.value).toBe('Verde');
      expect(pantalla.textContent).not.toContain('ORA-detalle interno');
      expect(nombres()).toHaveLength(2);
      guardar();
      http.expectOne(ruta).flush({ idColor: 3, nombre: 'Verde' });
      await estabilizar();
      expect(nombres()).toHaveLength(3);
    },
  );

  it('advierte el alcance global del renombrado y solo guarda después de confirmar', async () => {
    await cargar();
    pulsar('Editar');
    escribir('#nombre-color', 'Celeste');
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    guardar();
    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('todas las telas'));
    http.expectNone(`${ruta}/1`);
    confirmar.mockReturnValue(true);
    guardar();
    const cambio = http.expectOne(`${ruta}/1`);
    expect(cambio.request.method).toBe('PATCH');
    expect(cambio.request.body).toEqual({ nombre: 'Celeste' });
    cambio.flush({ ...azul, nombre: 'Celeste' });
    await estabilizar();
    expect(nombres()).toEqual(['Celeste', 'Rojo']);
    expect(pantalla.textContent).toContain('se actualizó en todas las telas');
  });

  it('conserva un color en uso y elimina solo después del éxito', async () => {
    await cargar();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    pulsar('Eliminar');
    http.expectNone(`${ruta}/1`);
    confirmar.mockReturnValue(true);
    pulsar('Editar');
    pulsar('Eliminar');
    http.expectOne(`${ruta}/1`).flush({}, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(nombres()).toEqual(['Azul', 'Rojo']);
    expect(pantalla.textContent).toContain('en uso');
    expect(pantalla.querySelector<HTMLInputElement>('#nombre-color')!.value).toBe('Azul');
    pulsar('Eliminar');
    http.expectOne(`${ruta}/1`).flush(null, { status: 204, statusText: 'No Content' });
    await estabilizar();
    expect(nombres()).toEqual(['Rojo']);
    expect(pantalla.querySelector('h2')?.textContent).toBe('Nuevo color');
  });

  it('respeta los permisos por operación y su pérdida mientras se edita', async () => {
    await cargar();
    permisos.set([PERMISOS_COLORES.consultar, PERMISOS_COLORES.modificar]);
    fixture.detectChanges();
    expect(pantalla.querySelector('form')).toBeNull();
    expect(
      [...pantalla.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Eliminar'),
    ).toBe(false);
    pulsar('Editar');
    escribir('#nombre-color', 'Celeste');
    permisos.set([PERMISOS_COLORES.consultar]);
    fixture.detectChanges();
    guardar();
    expect(pantalla.querySelector<HTMLInputElement>('#nombre-color')!.readOnly).toBe(true);
    expect(pantalla.querySelector('button[type="submit"]')).toBeNull();
    http.expectNone((p) => p.method !== 'GET');
    pulsar('Cancelar edición');
    expect(pantalla.querySelector('form')).toBeNull();
    expect(nombres()).toHaveLength(2);
  });

  it('distingue un error del listado vacío y permite volver a consultar', async () => {
    http.expectOne(ruta).flush({}, { status: 500, statusText: 'Error' });
    await estabilizar();
    expect(pantalla.textContent).toContain('No pudimos cargar');
    expect(pantalla.textContent).not.toContain('Todavía no hay');
    pulsar('Actualizar');
    http.expectOne(ruta).flush([]);
    await estabilizar();
    expect(pantalla.textContent).toContain('Todavía no hay colores registrados');
  });
});
