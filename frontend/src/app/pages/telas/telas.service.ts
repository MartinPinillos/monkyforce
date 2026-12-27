import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { DatosTela, Tela } from './tela';

@Injectable({ providedIn: 'root' })
export class TelasService {
  private readonly clienteHttp = inject(HttpClient);
  private readonly ruta = `${entorno.urlApi}/telas`;

  listar(): Promise<Tela[]> {
    return firstValueFrom(this.clienteHttp.get<Tela[]>(this.ruta));
  }

  obtener(idTela: number): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.get<Tela>(`${this.ruta}/${idTela}`));
  }

  crear(datos: DatosTela): Promise<Tela> {
    return firstValueFrom(this.clienteHttp.post<Tela>(this.ruta, datos));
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
