import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import type {
  ConvertirTelaDto,
  UnidadMedidaTela,
  UnidadConversionTela,
} from './telas.dto';
import { validarConversion, validarDecimal } from './telas.validation';

export function unidadConversion(
  unidad: UnidadMedidaTela,
): UnidadConversionTela {
  return unidad === 'KG' ? 'm/kg' : 'kg/m';
}

// Enteros escalados para redondear una sola vez, a milésimas de metro (mitad hacia arriba).
export function calcularMetros(
  kilogramos: number,
  unidad: UnidadMedidaTela,
  factor: number,
): number {
  validarDecimal(kilogramos, 12, 3, 'Kilogramos', true);
  validarDecimal(factor, 9, 6, 'Conversión');
  const masa = BigInt(kilogramos.toFixed(3).replace('.', ''));
  const conversion = BigInt(factor.toFixed(6).replace('.', ''));
  const numerador = unidad === 'KG' ? masa * conversion : masa * 1000000n;
  const denominador = unidad === 'KG' ? 1000000n : conversion;
  const milesimas = (2n * numerador + denominador) / (2n * denominador);
  if (milesimas >= 1000000000000000n) {
    throw new BadRequestException(
      'El resultado supera los 12 enteros y 3 decimales admitidos para metros',
    );
  }
  return Number(milesimas) / 1000;
}

@Injectable()
export class ConversionTelasService {
  constructor(
    @InjectRepository(Tela) private readonly telas: Repository<Tela>,
  ) {}

  async convertir(idTela: number, dto: ConvertirTelaDto) {
    const kilogramos = validarConversion(dto);
    // Siempre se lee el factor vigente; no se conserva una copia histórica en el cálculo.
    const tela = await this.telas.findOneBy({ idTela });
    if (!tela) throw new NotFoundException('Tela inexistente');
    if (tela.factorConversion === null) {
      throw new ConflictException(
        'Completá la conversión de la tela antes de calcular metros',
      );
    }
    return {
      idTela,
      kilogramos,
      metros: calcularMetros(
        kilogramos,
        tela.unidadMedida,
        tela.factorConversion,
      ),
      factorConversion: tela.factorConversion,
      unidadConversion: unidadConversion(tela.unidadMedida),
    };
  }
}
