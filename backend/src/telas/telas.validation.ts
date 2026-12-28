import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Tela } from './tela.entity';
import type { BuscarTelasDto, ColorAltaDto, UsoTela } from './telas.dto';

const USOS_TELA: readonly unknown[] = ['principal', 'complemento', 'ambas'];

function validarUso(valor: unknown): UsoTela {
  if (!USOS_TELA.includes(valor)) {
    throw new BadRequestException('Uso: principal, complemento o ambas');
  }
  return valor as UsoTela;
}

export function validarDecimal(
  valor: unknown,
  enteros: number,
  decimales: number,
  campo: string,
  admiteCero = false,
): number {
  if (
    typeof valor !== 'number' ||
    !Number.isFinite(valor) ||
    valor < 0 ||
    (!admiteCero && valor === 0) ||
    valor >= 10 ** enteros ||
    Number(valor.toFixed(decimales)) !== valor
  ) {
    throw new BadRequestException(
      `${campo}: número ${admiteCero ? 'no negativo' : 'positivo'} de hasta ${enteros} enteros y ${decimales} decimales`,
    );
  }
  return valor;
}

export function validarBusquedaTelas(consulta: unknown): BuscarTelasDto {
  const datos = validarObjeto(consulta, ['buscar', 'activa', 'uso']);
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
  if ('uso' in datos) resultado.uso = validarUso(datos.uso);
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
    'uso',
    'factorConversion',
    ...(!parcial ? ['colores'] : []),
  ]);
  const resultado: Partial<Tela> = {};
  if (!parcial || 'uso' in datos) {
    resultado.uso =
      parcial && datos.uso === null ? null : validarUso(datos.uso);
  }
  if (!parcial || 'factorConversion' in datos) {
    resultado.factorConversion =
      parcial && datos.factorConversion === null
        ? null
        : validarDecimal(datos.factorConversion, 9, 6, 'Conversión');
  }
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

export function validarColoresAlta(valor: unknown): ColorAltaDto[] {
  if (valor === undefined) return [];
  if (!Array.isArray(valor) || valor.length > 100) {
    throw new BadRequestException('Colores: lista de hasta 100 selecciones');
  }
  const claves = new Set<string>();
  return valor.map((seleccion: unknown) => {
    const color = validarObjeto(seleccion, ['idColor', 'nombre']);
    let resultado: ColorAltaDto;
    let clave: string;
    if ('idColor' in color && !('nombre' in color)) {
      if (
        typeof color.idColor !== 'number' ||
        !Number.isSafeInteger(color.idColor) ||
        color.idColor < 1
      ) {
        throw new BadRequestException('ID de color inválido');
      }
      resultado = { idColor: color.idColor };
      clave = `id:${color.idColor}`;
    } else if ('nombre' in color && !('idColor' in color)) {
      const nombre = validarNombre(color.nombre, 40);
      resultado = { nombre };
      clave = `nombre:${nombre}`;
    } else {
      throw new BadRequestException('Indique idColor o nombre para cada color');
    }
    if (claves.has(clave))
      throw new BadRequestException('La selección contiene colores repetidos');
    claves.add(clave);
    return resultado;
  });
}

export function validarConversion(body: unknown): number {
  const datos = validarObjeto(body, ['kilogramos']);
  return validarDecimal(datos.kilogramos, 12, 3, 'Kilogramos', true);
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
