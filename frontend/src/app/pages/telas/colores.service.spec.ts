import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { entorno } from '../../../environments/environment';
import { interceptorSesion } from '../../core/auth/sesion.interceptor';
import { ColoresService } from './colores.service';

describe('ColoresService', () => {
  let servicio: ColoresService;
  let http: HttpTestingController;
  const ruta = `${entorno.urlApi}/colores`;
  const asociaciones = `${entorno.urlApi}/telas/7/colores`;
  const color = { idColor: 3, nombre: 'Azul' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorSesion])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    servicio = TestBed.inject(ColoresService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta catálogo y asociaciones con sesión', async () => {
    const catalogo = servicio.listar();
    const primera = http.expectOne(ruta);
    expect(primera.request.method).toBe('GET');
    expect(primera.request.withCredentials).toBe(true);
    primera.flush([color]);
    expect(await catalogo).toEqual([color]);
    const listado = servicio.listarPorTela(7);
    const segunda = http.expectOne(asociaciones);
    expect(segunda.request.method).toBe('GET');
    expect(segunda.request.withCredentials).toBe(true);
    segunda.flush([color]);
    expect(await listado).toEqual([color]);
  });

  it('usa los endpoints del catálogo y envía solo el nombre', async () => {
    const crear = servicio.crear('Azul');
    const alta = http.expectOne(ruta);
    expect(alta.request.method).toBe('POST');
    expect(alta.request.body).toEqual({ nombre: 'Azul' });
    alta.flush(color);
    expect(await crear).toEqual(color);
    const modificar = servicio.modificar(3, 'Celeste');
    const cambio = http.expectOne(`${ruta}/3`);
    expect(cambio.request.method).toBe('PATCH');
    expect(cambio.request.body).toEqual({ nombre: 'Celeste' });
    cambio.flush({ ...color, nombre: 'Celeste' });
    expect(await modificar).toEqual({ ...color, nombre: 'Celeste' });
    const eliminar = servicio.eliminar(3);
    const baja = http.expectOne(`${ruta}/3`);
    expect(baja.request.method).toBe('DELETE');
    baja.flush(null, { status: 204, statusText: 'No Content' });
    await eliminar;
  });

  it('asigna y quita mediante la relación, sin eliminar el catálogo', async () => {
    const asignar = servicio.asignar(7, 3);
    const alta = http.expectOne(`${asociaciones}/3`);
    expect(alta.request.method).toBe('POST');
    expect(alta.request.body).toEqual({});
    alta.flush(color);
    expect(await asignar).toEqual(color);
    const quitar = servicio.quitar(7, 3);
    const baja = http.expectOne(`${asociaciones}/3`);
    expect(baja.request.method).toBe('DELETE');
    baja.flush(null, { status: 204, statusText: 'No Content' });
    await quitar;
    http.expectNone(`${ruta}/3`);
  });
});
