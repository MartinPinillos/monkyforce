import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { ConversionTela, CrearTela, DatosTela, FiltrosTelas, Tela } from './tela';

@Injectable({ providedIn: 'root' })
export class TelasService {
  private readonly clienteHttp = inject(HttpClient);
  private readonly ruta = `${entorno.urlApi}/telas`;

  listar(filtros: FiltrosTelas = {}): Promise<Tela[]> {
    let parametros = new HttpParams();
    const buscar = filtros.buscar?.trim();
    if (buscar) parametros = parametros.set('buscar', buscar);
    if (filtros.activa) parametros = parametros.set('activa', filtros.activa);
    if (filtros.uso) parametros = parametros.set('uso', filtros.uso);
    return firstValueFrom(this.clienteHttp.get<Tela[]>(this.ruta, { params: parametros }));
  }

  obtener(idTela: number): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.get<Tela>(`${this.ruta}/${idTela}`));
  }

  crear(datos: CrearTela): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.post<Tela>(this.ruta, datos));
  }

  convertir(idTela: number, kilogramos: number): Promise<ConversionTela> {
    return firstValueFrom(
      this.clienteHttp.post<ConversionTela>(`${this.ruta}/${idTela}/conversion`, { kilogramos }),
    );
  }

  modificar(idTela: number, datos: DatosTela): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.patch<Tela>(`${this.ruta}/${idTela}`, datos));
  }

  desactivar(idTela: number): Promise<void> {
    return firstValueFrom(this.clienteHttp.delete<void>(`${this.ruta}/${idTela}`));
  }

  activar(idTela: number): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.patch<Tela>(`${this.ruta}/${idTela}`, { activa: 'Y' }));
  }
}
