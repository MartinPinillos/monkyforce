import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { entorno } from '../../../environments/environment';
import { Color } from './color';

@Injectable({ providedIn: 'root' })
export class ColoresService {
  private readonly http = inject(HttpClient);
  private readonly ruta = `${entorno.urlApi}/colores`;

  listar(): Promise<Color[]> {
    return firstValueFrom(this.http.get<Color[]>(this.ruta));
  }

  listarPorTela(idTela: number): Promise<Color[]> {
    return firstValueFrom(this.http.get<Color[]>(this.rutaTela(idTela)));
  }

  crear(nombre: string): Promise<Color> {
    return firstValueFrom(this.http.post<Color>(this.ruta, { nombre }));
  }

  modificar(idColor: number, nombre: string): Promise<Color> {
    return firstValueFrom(this.http.patch<Color>(`${this.ruta}/${idColor}`, { nombre }));
  }

  eliminar(idColor: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.ruta}/${idColor}`));
  }

  asignar(idTela: number, idColor: number): Promise<Color> {
    return firstValueFrom(this.http.post<Color>(`${this.rutaTela(idTela)}/${idColor}`, {}));
  }

  quitar(idTela: number, idColor: number): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.rutaTela(idTela)}/${idColor}`));
  }

  private rutaTela(idTela: number): string {
    return `${entorno.urlApi}/telas/${idTela}/colores`;
  }
}
