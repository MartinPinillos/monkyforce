import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import { validarTela } from './telas.validation';
import { traducirErrorMaestro } from './maestros-error';

@Injectable()
export class TelasService {
  constructor(
    @InjectRepository(Tela) private readonly telas: Repository<Tela>,
  ) {}

  listar(): Promise<Tela[]> {
    return this.telas.find({ order: { nombre: 'ASC', idTela: 'ASC' } });
  }

  async obtener(idTela: number): Promise<Tela> {
    const tela = await this.telas.findOneBy({ idTela });
    if (!tela) throw new NotFoundException('Tela inexistente');
    return tela;
  }

  async crear(body: unknown): Promise<Tela> {
    const datos = validarTela(body);
    try {
      return await this.telas.save(
        this.telas.create({ activa: 'Y', anchoReferenciaCm: null, ...datos }),
      );
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async modificar(idTela: number, body: unknown): Promise<Tela> {
    const datos = validarTela(body, true);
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
