import { BadRequestException } from '@nestjs/common';
import { validarNombre, validarObjeto, validarTela } from './telas.validation';

describe('Validación de los DTOs de telas y colores', () => {
  it('conserva las reglas del contrato de alta y modificación parcial', () => {
    expect(validarTela({ nombre: 'Jersey', unidadMedida: 'M' })).toEqual({
      nombre: 'Jersey',
      unidadMedida: 'M',
    });
    expect(validarTela({ anchoReferenciaCm: null }, true)).toEqual({
      anchoReferenciaCm: null,
    });
    expect(validarTela({ activa: 'Y' }, true)).toEqual({ activa: 'Y' });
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
      expect(() => validarTela(body)).toThrow(BadRequestException);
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
