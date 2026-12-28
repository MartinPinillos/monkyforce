import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  calcularMetros,
  ConversionTelasService,
} from './conversion-telas.service';
import { Tela } from './tela.entity';

describe('Conversión de telas', () => {
  it('convierte kilos a metros con ambas unidades', () => {
    expect(calcularMetros(10, 'KG', 3)).toBe(30);
    expect(calcularMetros(10, 'M', 0.25)).toBe(40);
  });

  it('redondea a milésimas sin errores binarios y sin redondear el factor antes de calcular', () => {
    expect(calcularMetros(1.005, 'KG', 1)).toBe(1.005);
    expect(calcularMetros(1, 'KG', 0.1005)).toBe(0.101);
    expect(calcularMetros(1, 'M', 3)).toBe(0.333);
    expect(calcularMetros(0, 'KG', 0.000001)).toBe(0);
    expect(calcularMetros(0.001, 'M', 0.000001)).toBe(1000);
  });

  it('rechaza cantidades, factores y resultados fuera del rango admitido', () => {
    expect(() => calcularMetros(-1, 'KG', 3)).toThrow(BadRequestException);
    expect(() => calcularMetros(1, 'KG', 0)).toThrow(BadRequestException);
    expect(() => calcularMetros(999999999999, 'M', 0.000001)).toThrow(
      BadRequestException,
    );
  });

  it('consulta el factor vigente para el mismo registro y nunca almacena resultados derivados', async () => {
    const findOneBy = jest
      .fn()
      .mockResolvedValueOnce({ unidadMedida: 'KG', factorConversion: 3 })
      .mockResolvedValueOnce({ unidadMedida: 'KG', factorConversion: 4 });
    const servicio = new ConversionTelasService({
      findOneBy,
    } as unknown as Repository<Tela>);
    expect((await servicio.convertir(1, { kilogramos: 10 })).metros).toBe(30);
    expect((await servicio.convertir(1, { kilogramos: 10 })).metros).toBe(40);
    expect(findOneBy).toHaveBeenCalledTimes(2);
  });

  it('distingue una tela inexistente de una tela anterior incompleta', async () => {
    const findOneBy = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ factorConversion: null });
    const servicio = new ConversionTelasService({
      findOneBy,
    } as unknown as Repository<Tela>);
    await expect(
      servicio.convertir(1, { kilogramos: 10 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      servicio.convertir(1, { kilogramos: 10 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
