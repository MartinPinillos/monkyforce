import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AuthService } from '../../core/auth/auth.service';
import { UsuarioSesion } from '../../core/auth/usuario-sesion';
import { entorno } from '../../../environments/environment';

describe('Acceso a telas', () => {
  let controladorHttp: HttpTestingController;
  const usuario = signal<UsuarioSesion | null>(null);
  const sesion = {
    usuario,
    cerrandoSesion: signal(false),
    errorConexion: signal(''),
    restaurarSesion: vi.fn().mockResolvedValue(undefined),
    tienePermisos: (permisos: readonly string[]) =>
      !!usuario() && permisos.every((permiso) => usuario()!.permissions.includes(permiso)),
  };

  beforeEach(() => {
    usuario.set(null);
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: sesion },
      ],
    });
    controladorHttp = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controladorHttp.verify());

  function ingresar(permisos: string[]): void {
    usuario.set({ id: 1, loginName: 'operador', roles: [], permissions: permisos });
  }

  it('redirige al login cuando no existe una sesión', async () => {
    const navegacion = await RouterTestingHarness.create();
    await navegacion.navigateByUrl('/telas');
    expect(TestBed.inject(Router).url).toBe('/login');
    controladorHttp.expectNone(`${entorno.urlApi}/telas`);
  });

  it.each([
    { permisos: [] },
    { permisos: ['telas:crear'] },
    { permisos: ['telas:modificar', 'telas:reactivar'] },
  ])(
    'rechaza la URL directa sin consultar aunque existan otros permisos: $permisos',
    async (caso) => {
      ingresar(caso.permisos);
      const navegacion = await RouterTestingHarness.create();
      await navegacion.navigateByUrl('/telas');
      expect(TestBed.inject(Router).url).toBe('/acceso-denegado');
      expect(navegacion.fixture.nativeElement.querySelector('a[href="/telas"]')).toBeNull();
      controladorHttp.expectNone(`${entorno.urlApi}/telas`);
    },
  );

  it('permite entrar con consultar y no ofrece acciones de escritura', async () => {
    ingresar(['telas:consultar']);
    const navegacion = await RouterTestingHarness.create();
    await navegacion.navigateByUrl('/telas');
    expect(TestBed.inject(Router).url).toBe('/telas');
    controladorHttp.expectOne(`${entorno.urlApi}/telas`).flush([]);
    await Promise.resolve();
    navegacion.detectChanges();
    const pantalla = navegacion.fixture.nativeElement as HTMLElement;
    expect(pantalla.querySelector('a[href="/telas"]')).not.toBeNull();
    const botones = [...pantalla.querySelectorAll('button')].map((boton) =>
      boton.textContent?.trim(),
    );
    expect(botones).not.toContain('Nueva tela');
    expect(pantalla.querySelector('dialog button[type="submit"]')).toBeNull();
  });

  it('actualiza el sidebar cuando cambian los permisos de la sesión', async () => {
    ingresar(['telas:consultar']);
    const navegacion = await RouterTestingHarness.create('/');
    const pantalla = navegacion.fixture.nativeElement as HTMLElement;
    expect(pantalla.querySelector('a[href="/telas"]')).not.toBeNull();
    ingresar([]);
    navegacion.detectChanges();
    expect(pantalla.querySelector('a[href="/telas"]')).toBeNull();
    expect(pantalla.querySelector('a[href="/"]')).not.toBeNull();
  });

  it('permite consultar Colores sin permisos de Telas y muestra su entrada en el menú', async () => {
    ingresar(['colores:consultar']);
    const navegacion = await RouterTestingHarness.create();
    await navegacion.navigateByUrl('/colores');
    expect(TestBed.inject(Router).url).toBe('/colores');
    controladorHttp.expectOne(`${entorno.urlApi}/colores`).flush([]);
    await Promise.resolve();
    navegacion.detectChanges();
    const pantalla = navegacion.fixture.nativeElement as HTMLElement;
    expect(pantalla.querySelector('a[href="/colores"]')).not.toBeNull();
    expect(pantalla.querySelector('a[href="/telas"]')).toBeNull();
    expect(pantalla.querySelector('form')).toBeNull();
  });

  it('rechaza la URL de Colores si falta el permiso de consulta', async () => {
    ingresar(['colores:crear', 'telas:consultar']);
    const navegacion = await RouterTestingHarness.create();
    await navegacion.navigateByUrl('/colores');
    expect(TestBed.inject(Router).url).toBe('/acceso-denegado');
    expect(navegacion.fixture.nativeElement.querySelector('a[href="/colores"]')).toBeNull();
    controladorHttp.expectNone(`${entorno.urlApi}/colores`);
  });
});
