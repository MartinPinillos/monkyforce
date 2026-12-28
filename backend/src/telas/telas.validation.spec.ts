import { BadRequestException } from '@nestjs/common';
import {
  validarNombre,
  validarObjeto,
  validarTela,
  validarColoresAlta,
} from './telas.validation';

describe('Validación de los DTOs de telas y colores', () => {
  it('conserva las reglas del contrato de alta y modificación parcial', () => {
    expect(
      validarTela({
        nombre: 'Jersey',
        unidadMedida: 'M',
        uso: 'principal',
        factorConversion: 0.25,
      }),
    ).toEqual({
      nombre: 'Jersey',
      unidadMedida: 'M',
      uso: 'principal',
      factorConversion: 0.25,
    });
    expect(validarTela({ anchoReferenciaCm: null }, true)).toEqual({
      anchoReferenciaCm: null,
    });
    expect(validarTela({ activa: 'Y' }, true)).toEqual({ activa: 'Y' });
  });

  it.each([0, -1, NaN, Infinity, '3', 0.0000001, 1e9, null])(
    'rechaza conversión inválida %p',
    (factorConversion) => {
      expect(() =>
        validarTela({
          nombre: 'Jersey',
          unidadMedida: 'KG',
          uso: 'ambas',
          factorConversion,
        }),
      ).toThrow(BadRequestException);
    },
  );

  it('permite completar progresivamente una tela anterior sin inventar datos', () => {
    expect(validarTela({ uso: 'complemento' }, true)).toEqual({
      uso: 'complemento',
    });
    expect(validarTela({ factorConversion: null }, true)).toEqual({
      factorConversion: null,
    });
    expect(() => validarTela({ nombre: 'Jersey', unidadMedida: 'M' })).toThrow(
      BadRequestException,
    );
  });

  it.each([
    null,
    {},
    [{ idColor: 1 }, { idColor: 1 }],
    [{ nombre: 'Rojo' }, { nombre: 'Rojo' }],
    [{ idColor: 1, nombre: 'Rojo' }],
    [{ idColor: '1' }],
    [{ nombre: '  ' }],
  ])('rechaza selecciones de colores inválidas %p', (colores) => {
    expect(() => validarColoresAlta(colores)).toThrow(BadRequestException);
  });

  it.each([
    null,
    [],
    { nombre: '', unidadMedida: 'M' },
    { nombre: 'Jersey', unidadMedida: 'metro' },
    { nombre: 'Jersey', unidadMedida: 'M', idTela: 1 },
    { nombre: 'Jersey', unidadMedida: 'M', anchoReferenciaCm: '150' },
    { nombre: 'Jersey', unidadMedida: 'M', anchoReferenciaCm: Infinity },
    { nombre: 'Jersey', unidadMedida: 'M', anchoReferenciaCm: 1.1234 },
    { nombre: 'Jersey', unidadMedida: 'M', activa: true },
  ])(
    'rechaza un alta inválida aunque el cuerpo llegue sin transformar: %p',
    (body) => {
      const datos =
        body && !Array.isArray(body)
          ? { uso: 'principal', factorConversion: 3, ...body }
          : body;
      expect(() => validarTela(datos)).toThrow(BadRequestException);
    },
  );

  it('rechaza un PATCH vacío y campos desconocidos en colores', () => {
    expect(() => validarTela({}, true)).toThrow(BadRequestException);
    expect(() =>
      validarObjeto({ nombre: 'Rojo', activa: 'Y' }, ['nombre']),
    ).toThrow(BadRequestException);
    expect(() => validarNombre('   ', 40)).toThrow(BadRequestException);
    expect(() => validarNombre('x'.repeat(41), 40)).toThrow(
      BadRequestException,
    );
  });
});
