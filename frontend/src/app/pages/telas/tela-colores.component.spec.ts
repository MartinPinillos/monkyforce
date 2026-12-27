import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { entorno } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from '../../core/auth/permisos';
import { TelaColoresComponent } from './tela-colores.component';

describe('TelaColoresComponent', () => {
  let fixture: ComponentFixture<TelaColoresComponent>;
  let http: HttpTestingController;
  let pantalla: HTMLElement;
  const ruta = `${entorno.urlApi}/colores`;
  const asociaciones = `${entorno.urlApi}/telas/7/colores`;
  const azul = { idColor: 1, nombre: 'Azul' };
  const rojo = { idColor: 2, nombre: 'Rojo' };
  const permisos = signal<string[]>([]);

  beforeEach(async () => {
    permisos.set([...Object.values(PERMISOS_TELAS), ...Object.values(PERMISOS_COLORES)]);
    await TestBed.configureTestingModule({
      imports: [TelaColoresComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            tienePermisos: (lista: string[]) => lista.every((p) => permisos().includes(p)),
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TelaColoresComponent);
    fixture.componentRef.setInput('idTela', 7);
    pantalla = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function estabilizar() {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function cargar() {
    http.expectOne(asociaciones).flush([azul]);
    http.expectOne(ruta).flush([azul, rojo]);
    await estabilizar();
  }
  function boton(texto: string): HTMLButtonElement | undefined {
    return [...pantalla.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
  }
  function pulsar(texto: string) {
    expect(boton(texto)).toBeTruthy();
    boton(texto)!.click();
    fixture.detectChanges();
  }
  function seleccionar(id: number) {
    const select = pantalla.querySelector<HTMLSelectElement>('select')!;
    select.value = String(id);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  }
  function escribir(id: string, valor: string) {
    const input = pantalla.querySelector<HTMLInputElement>(id)!;
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
  function nombres() {
    return [...pantalla.querySelectorAll('li span')].map((n) => n.textContent);
  }

  it('muestra asociaciones, impide duplicados y asigna sin recargar', async () => {
    await cargar();
    expect(nombres()).toEqual(['Azul']);
    seleccionar(1);
    expect(boton('Asignar color')!.disabled).toBe(true);
    pulsar('Asignar color');
    http.expectNone(`${asociaciones}/1`);
    seleccionar(2);
    pulsar('Asignar color');
    pulsar('Asignar color');
    http.expectOne(`${asociaciones}/2`).flush(rojo);
    await estabilizar();
    expect(nombres()).toEqual(['Azul', 'Rojo']);
    expect(boton('Asignar color')!.disabled).toBe(true);
    expect(pantalla.textContent).toContain('Color asignado');
  });

  it('quita solamente la asociación y permite volver a asignar', async () => {
    await cargar();
    seleccionar(1);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Quitar');
    http.expectOne(`${asociaciones}/1`).flush(null, { status: 204, statusText: 'No Content' });
    await estabilizar();
    expect(nombres()).toEqual([]);
    expect(boton('Asignar color')!.disabled).toBe(false);
    expect(pantalla.querySelector('option[value="1"]')).not.toBeNull();
  });

  it('valida el nombre, crea en el catálogo y no asigna automáticamente', async () => {
    await cargar();
    escribir('#nuevo-color', '   ');
    pulsar('Crear color');
    expect(pantalla.querySelector('[role="alert"]')?.textContent).toContain('40 caracteres');
    escribir('#nuevo-color', 'x'.repeat(41));
    pulsar('Crear color');
    http.expectNone(ruta);
    escribir('#nuevo-color', ' Verde ');
    pulsar('Crear color');
    const alta = http.expectOne(ruta);
    expect(alta.request.body).toEqual({ nombre: 'Verde' });
    alta.flush({ idColor: 3, nombre: 'Verde' });
    await estabilizar();
    expect(nombres()).toEqual(['Azul']);
    expect(pantalla.querySelector<HTMLSelectElement>('select')!.value).toBe('3');
  });

  it('advierte el alcance del renombrado y actualiza ambas vistas tras confirmar', async () => {
    await cargar();
    seleccionar(1);
    pulsar('Renombrar color');
    escribir('#renombrar-color', 'Celeste');
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    pulsar('Guardar nombre');
    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('todas las telas'));
    http.expectNone(`${ruta}/1`);
    confirmar.mockReturnValue(true);
    pulsar('Guardar nombre');
    http.expectOne(`${ruta}/1`).flush({ ...azul, nombre: 'Celeste' });
    await estabilizar();
    expect(nombres()).toEqual(['Celeste']);
    expect(pantalla.querySelector('option[value="1"]')?.textContent).toContain('Celeste');
  });

  it('conserva selección y asociaciones ante 409 y 403', async () => {
    await cargar();
    seleccionar(2);
    pulsar('Asignar color');
    http.expectOne(`${asociaciones}/2`).flush({}, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(pantalla.textContent).toContain('ya está asociado o existe un conflicto');
    expect(nombres()).toEqual(['Azul']);
    expect(pantalla.querySelector<HTMLSelectElement>('select')!.value).toBe('2');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Quitar');
    http.expectOne(`${asociaciones}/1`).flush({}, { status: 403, statusText: 'Forbidden' });
    await estabilizar();
    expect(pantalla.textContent).toContain('No tenés permisos');
    expect(nombres()).toEqual(['Azul']);
  });

  it('conserva el catálogo si tiene referencias y elimina solo después del éxito', async () => {
    await cargar();
    seleccionar(2);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    pulsar('Eliminar del catálogo');
    http.expectOne(`${ruta}/2`).flush({}, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(pantalla.textContent).toContain('referencias existentes');
    expect(pantalla.querySelector('option[value="2"]')).not.toBeNull();
    pulsar('Eliminar del catálogo');
    http.expectOne(`${ruta}/2`).flush(null, { status: 204, statusText: 'No Content' });
    await estabilizar();
    expect(pantalla.querySelector('option[value="2"]')).toBeNull();
    expect(nombres()).toEqual(['Azul']);
  });

  it('respeta los permisos específicos sin requerir permiso de edición de tela', async () => {
    await cargar();
    permisos.set([
      PERMISOS_TELAS.consultar,
      PERMISOS_COLORES.consultar,
      PERMISOS_TELAS.asignarColor,
    ]);
    fixture.detectChanges();
    seleccionar(2);
    expect(boton('Asignar color')?.disabled).toBe(false);
    for (const texto of ['Quitar', 'Crear color', 'Renombrar color', 'Eliminar del catálogo']) {
      expect(boton(texto)).toBeUndefined();
    }
    permisos.set([PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar]);
    fixture.detectChanges();
    expect(boton('Asignar color')).toBeUndefined();
    expect(nombres()).toEqual(['Azul']);
  });

  it('permite reintentar una consulta fallida sin tratarla como lista vacía', async () => {
    http.expectOne(asociaciones).flush({}, { status: 500, statusText: 'Error' });
    http.expectOne(ruta).flush([azul, rojo]);
    await estabilizar();
    expect(pantalla.textContent).toContain('No pudimos consultar los colores');
    expect(pantalla.textContent).not.toContain('No hay colores asociados');
    seleccionar(2);
    expect(boton('Asignar color')!.disabled).toBe(true);
    pulsar('Actualizar colores');
    await cargar();
    expect(nombres()).toEqual(['Azul']);
  });
});
