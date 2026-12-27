import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Tela } from './tela.entity';
import type { BuscarTelasDto } from './telas.dto';

export function validarBusquedaTelas(consulta: unknown): BuscarTelasDto {
  const datos = validarObjeto(consulta, ['buscar', 'activa']);
  const resultado: BuscarTelasDto = {};
  if ('buscar' in datos) {
    if (typeof datos.buscar !== 'string' || [...datos.buscar].length > 120) {
      throw new BadRequestException('Búsqueda inválida: hasta 120 caracteres');
    }
    const buscar = datos.buscar.trim();
    if (buscar) resultado.buscar = buscar;
  }
  if ('activa' in datos) {
    if (datos.activa !== 'Y' && datos.activa !== 'N')
      throw new BadRequestException('Activa: Y o N');
    resultado.activa = datos.activa;
  }
  return resultado;
}

export function validarObjeto(
  body: unknown,
  campos: string[],
): Record<string, unknown> {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((campo) => !campos.includes(campo))
  ) {
    throw new BadRequestException('Campos inválidos');
  }
  return body as Record<string, unknown>;
}

export function validarNombre(valor: unknown, longitud: number): string {
  if (
    typeof valor !== 'string' ||
    !valor.trim() ||
    [...valor].length > longitud
  ) {
    throw new BadRequestException(
      `Nombre obligatorio de hasta ${longitud} caracteres`,
    );
  }
  return valor;
}

export function validarTela(body: unknown, parcial = false): Partial<Tela> {
  const datos = validarObjeto(body, [
    'nombre',
    'unidadMedida',
    'anchoReferenciaCm',
    'activa',
  ]);
  const resultado: Partial<Tela> = {};
  if (!parcial || 'nombre' in datos)
    resultado.nombre = validarNombre(datos.nombre, 120);
  if (!parcial || 'unidadMedida' in datos) {
    if (datos.unidadMedida !== 'M' && datos.unidadMedida !== 'KG') {
      throw new BadRequestException('Unidad de medida: M o KG');
    }
    resultado.unidadMedida = datos.unidadMedida;
  }
  if ('activa' in datos) {
    if (datos.activa !== 'Y' && datos.activa !== 'N')
      throw new BadRequestException('Activa: Y o N');
    resultado.activa = datos.activa;
  }
  if ('anchoReferenciaCm' in datos) {
    const ancho = datos.anchoReferenciaCm;
    if (
      ancho !== null &&
      (typeof ancho !== 'number' ||
        !Number.isFinite(ancho) ||
        Math.abs(ancho) >= 1e13 ||
        Number(ancho.toFixed(3)) !== ancho)
    ) {
      throw new BadRequestException(
        'Ancho inválido: máximo 13 enteros y 3 decimales, o null',
      );
    }
    resultado.anchoReferenciaCm = ancho;
  }
  if (parcial && !Object.keys(resultado).length)
    throw new BadRequestException('Indique al menos un campo');
  return resultado;
}

@Injectable()
export class IdMaestroPipe implements PipeTransform<string, number> {
  transform(valor: string): number {
    const id = Number(valor);
    if (!/^\d+$/.test(valor) || !Number.isSafeInteger(id) || id < 1) {
      throw new BadRequestException('ID inválido');
    }
    return id;
  }
}
