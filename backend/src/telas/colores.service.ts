import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Color } from './color.entity';
import { TelaColor } from './tela-color.entity';
import { TelasService } from './telas.service';
import { validarNombre, validarObjeto } from './telas.validation';
import { traducirErrorMaestro } from './maestros-error';
import type { CrearColorDto, ModificarColorDto } from './telas.dto';

@Injectable()
export class ColoresService {
  constructor(
    @InjectRepository(Color) private readonly colores: Repository<Color>,
    @InjectRepository(TelaColor)
    private readonly asociaciones: Repository<TelaColor>,
    private readonly telas: TelasService,
  ) {}

  listar(): Promise<Color[]> {
    return this.colores.find({ order: { nombre: 'ASC', idColor: 'ASC' } });
  }

  async obtener(idColor: number): Promise<Color> {
    const color = await this.colores.findOneBy({ idColor });
    if (!color) throw new NotFoundException('Color inexistente');
    return color;
  }

  async crear(dto: CrearColorDto): Promise<Color> {
    const nombre = validarNombre(validarObjeto(dto, ['nombre']).nombre, 40);
    try {
      return await this.colores.save(this.colores.create({ nombre }));
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async modificar(idColor: number, dto: ModificarColorDto): Promise<Color> {
    const nombre = validarNombre(validarObjeto(dto, ['nombre']).nombre, 40);
    try {
      const resultado = await this.colores.update({ idColor }, { nombre });
      if (!resultado.affected) throw new NotFoundException('Color inexistente');
      return await this.obtener(idColor);
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async eliminar(idColor: number): Promise<void> {
    try {
      const resultado = await this.colores.delete({ idColor });
      if (!resultado.affected) throw new NotFoundException('Color inexistente');
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async listarPorTela(idTela: number): Promise<Color[]> {
    await this.telas.obtener(idTela);
    const asociaciones = await this.asociaciones.find({
      where: { idTela },
      relations: { color: true },
      order: { color: { nombre: 'ASC', idColor: 'ASC' } },
    });
    return asociaciones.map(({ color }) => color);
  }

  async asignar(idTela: number, idColor: number): Promise<Color> {
    await this.telas.obtener(idTela);
    const color = await this.obtener(idColor);
    try {
      await this.asociaciones.insert({ idTela, idColor });
      return color;
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async quitar(idTela: number, idColor: number): Promise<void> {
    await this.telas.obtener(idTela);
    try {
      const resultado = await this.asociaciones.delete({ idTela, idColor });
      if (!resultado.affected)
        throw new NotFoundException('Asociación inexistente');
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }
}
