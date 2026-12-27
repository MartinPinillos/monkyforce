import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import { validarBusquedaTelas, validarTela } from './telas.validation';
import type {
  BuscarTelasDto,
  CrearTelaDto,
  ModificarTelaDto,
} from './telas.dto';
import { traducirErrorMaestro } from './maestros-error';

@Injectable()
export class TelasService {
  constructor(
    @InjectRepository(Tela) private readonly telas: Repository<Tela>,
  ) {}

  listar(consulta: BuscarTelasDto = {}): Promise<Tela[]> {
    const { buscar, activa } = validarBusquedaTelas(consulta);
    const listado = this.telas
      .createQueryBuilder('tela')
      .orderBy('tela.nombre', 'ASC')
      .addOrderBy('tela.idTela', 'ASC');
    if (buscar) {
      // Buscar texto literal: %, _ y la propia barra no amplían el patrón LIKE.
      const patron = buscar.toLowerCase().replace(/[\\%_]/g, '\\$&');
      listado.andWhere("LOWER(tela.nombre) LIKE :buscar ESCAPE '\\'", {
        buscar: `%${patron}%`,
      });
    }
    if (activa) listado.andWhere('tela.activa = :activa', { activa });
    return listado.getMany();
  }

  async obtener(idTela: number): Promise<Tela> {
    const tela = await this.telas.findOneBy({ idTela });
    if (!tela) throw new NotFoundException('Tela inexistente');
    return tela;
  }

  async crear(dto: CrearTelaDto): Promise<Tela> {
    const datos = validarTela(dto);
    try {
      return await this.telas.save(
        this.telas.create({ activa: 'Y', anchoReferenciaCm: null, ...datos }),
      );
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async modificar(idTela: number, dto: ModificarTelaDto): Promise<Tela> {
    const datos = validarTela(dto, true);
    try {
      const resultado = await this.telas.update({ idTela }, datos);
      if (!resultado.affected) throw new NotFoundException('Tela inexistente');
      return await this.obtener(idTela);
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async darDeBaja(idTela: number): Promise<void> {
    await this.modificar(idTela, { activa: 'N' });
  }
}
