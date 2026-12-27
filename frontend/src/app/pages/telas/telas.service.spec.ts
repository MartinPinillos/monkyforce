import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entorno } from '../../../environments/environment';
import { interceptorSesion } from '../../core/auth/sesion.interceptor';
import { Tela } from './tela';
import { TelasService } from './telas.service';

describe('TelasService', () => {
  let servicio: TelasService;
  let controladorHttp: HttpTestingController;
  const ruta = `${entorno.urlApi}/telas`;
  const datos = { nombre: 'Jersey', unidadMedida: 'M' as const, anchoReferenciaCm: null };
  const tela: Tela = { idTela: 1, activa: 'Y', ...datos };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorSesion])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    servicio = TestBed.inject(TelasService);
    controladorHttp = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controladorHttp.verify());

  it('consulta el listado y el detalle enviando las cookies de sesión', async () => {
    const listado = servicio.listar();
    const peticion = controladorHttp.expectOne(ruta);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.withCredentials).toBe(true);
    peticion.flush([tela]);
    expect(await listado).toEqual([tela]);

    const detalle = servicio.obtener(1);
    controladorHttp.expectOne(`${ruta}/1`).flush(tela);
    expect(await detalle).toEqual(tela);
  });

  it('envía los datos de alta y edición sin cambiar el estado', async () => {
    const alta = servicio.crear(datos);
    const peticionAlta = controladorHttp.expectOne(ruta);
    expect(peticionAlta.request.method).toBe('POST');
    expect(peticionAlta.request.body).toEqual(datos);
    peticionAlta.flush(tela);
    expect(await alta).toEqual(tela);

    const modificacion = servicio.modificar(1, { ...datos, anchoReferenciaCm: 150.125 });
    const peticionCambio = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionCambio.request.method).toBe('PATCH');
    expect(peticionCambio.request.body).toEqual({ ...datos, anchoReferenciaCm: 150.125 });
    peticionCambio.flush({ ...tela, anchoReferenciaCm: 150.125 });
    expect((await modificacion).anchoReferenciaCm).toBe(150.125);
  });

  it('usa baja lógica y permite reactivar con el contrato propuesto', async () => {
    const baja = servicio.desactivar(1);
    const peticionBaja = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionBaja.request.method).toBe('DELETE');
    peticionBaja.flush(null, { status: 204, statusText: 'No Content' });
    await baja;

    const alta = servicio.activar(1);
    const peticionAlta = controladorHttp.expectOne(`${ruta}/1`);
    expect(peticionAlta.request.method).toBe('PATCH');
    expect(peticionAlta.request.body).toEqual({ activa: 'Y' });
    peticionAlta.flush(tela);
    expect(await alta).toEqual(tela);
  });
});
