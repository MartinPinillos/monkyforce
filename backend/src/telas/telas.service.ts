import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import { Color } from './color.entity';
import { TelaColor } from './tela-color.entity';
import type { AuthUser } from '../auth/auth-user';
import {
  validarBusquedaTelas,
  validarColoresAlta,
  validarTela,
} from './telas.validation';
import { PERMISOS_COLORES, PERMISOS_TELAS } from './telas.permissions';
import { unidadConversion } from './conversion-telas.service';
import type {
  BuscarTelasDto,
  CrearTelaDto,
  ModificarTelaDto,
  TelaDto,
} from './telas.dto';
import { traducirErrorMaestro } from './maestros-error';

@Injectable()
export class TelasService {
  constructor(
    @InjectRepository(Tela) private readonly telas: Repository<Tela>,
  ) {}

  private consulta(repositorio: Repository<Tela>) {
    return repositorio
      .createQueryBuilder('tela')
      .leftJoin('tela.autorAlta', 'autor')
      .addSelect(['autor.id', 'autor.loginName']);
  }

  private presentar(tela: Tela): TelaDto {
    const camposPendientes: TelaDto['camposPendientes'] = [];
    if (tela.uso === null) camposPendientes.push('uso');
    if (tela.factorConversion === null)
      camposPendientes.push('factorConversion');
    return {
      idTela: tela.idTela,
      nombre: tela.nombre,
      unidadMedida: tela.unidadMedida,
      anchoReferenciaCm: tela.anchoReferenciaCm,
      activa: tela.activa,
      uso: tela.uso,
      factorConversion: tela.factorConversion,
      unidadConversion: unidadConversion(tela.unidadMedida),
      fechaAlta: tela.fechaAlta,
      autorAlta: tela.autorAlta
        ? { id: tela.autorAlta.id, loginName: tela.autorAlta.loginName }
        : null,
      informacionCompleta: camposPendientes.length === 0,
      camposPendientes,
    };
  }

  listar(consulta: BuscarTelasDto = {}): Promise<TelaDto[]> {
    const { buscar, activa, uso } = validarBusquedaTelas(consulta);
    const listado = this.consulta(this.telas)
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
    if (uso) listado.andWhere('tela.uso = :uso', { uso });
    return listado
      .getMany()
      .then((telas) => telas.map((tela) => this.presentar(tela)));
  }

  obtener(idTela: number): Promise<TelaDto> {
    return this.obtenerDesde(this.telas, idTela);
  }

  private async obtenerDesde(
    repositorio: Repository<Tela>,
    idTela: number,
  ): Promise<TelaDto> {
    const tela = await this.consulta(repositorio)
      .where('tela.idTela = :idTela', { idTela })
      .getOne();
    if (!tela) throw new NotFoundException('Tela inexistente');
    return this.presentar(tela);
  }

  async crear(dto: CrearTelaDto, usuario: AuthUser): Promise<TelaDto> {
    const datos = validarTela(dto);
    const colores = validarColoresAlta(dto.colores);
    const permisos: string[] = [PERMISOS_TELAS.crear];
    if (colores.length) permisos.push(PERMISOS_TELAS.asignarColor);
    if (colores.some((color) => 'nombre' in color))
      permisos.push(PERMISOS_COLORES.crear);
    if (!permisos.every((permiso) => usuario.permissions.includes(permiso))) {
      throw new ForbiddenException();
    }
    try {
      return await this.telas.manager.transaction(async (manager) => {
        const telas = manager.getRepository(Tela);
        const catalogo = manager.getRepository(Color);
        const asociaciones = manager.getRepository(TelaColor);
        const tela = await telas.save(
          telas.create({
            activa: 'Y',
            anchoReferenciaCm: null,
            ...datos,
            idUsuarioAlta: usuario.id,
            fechaAlta: new Date(),
          }),
        );
        for (const seleccion of colores) {
          let color: Color;
          if ('idColor' in seleccion) {
            const existente = await catalogo.findOneBy({
              idColor: seleccion.idColor,
            });
            if (!existente) throw new NotFoundException('Color inexistente');
            color = existente;
          } else {
            color = await catalogo.save(
              catalogo.create({ nombre: seleccion.nombre }),
            );
          }
          await asociaciones.insert({
            idTela: tela.idTela,
            idColor: color.idColor,
          });
        }
        return this.obtenerDesde(telas, tela.idTela);
      });
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async modificar(idTela: number, dto: ModificarTelaDto): Promise<TelaDto> {
    const datos = validarTela(dto, true);
    try {
      return await this.telas.manager.transaction(async (manager) => {
        const telas = manager.getRepository(Tela);
        const actual = await telas
          .createQueryBuilder('tela')
          .where('tela.idTela = :idTela', { idTela })
          .setLock('pessimistic_write')
          .getOne();
        if (!actual) throw new NotFoundException('Tela inexistente');
        if (
          datos.unidadMedida &&
          datos.unidadMedida !== actual.unidadMedida &&
          !('factorConversion' in datos)
        ) {
          throw new BadRequestException(
            'Al cambiar la unidad, indicá su factor de conversión o null si aún no lo conocés',
          );
        }
        await telas.update({ idTela }, datos);
        return this.obtenerDesde(telas, idTela);
      });
    } catch (error) {
      traducirErrorMaestro(error);
    }
  }

  async darDeBaja(idTela: number): Promise<void> {
    await this.modificar(idTela, { activa: 'N' });
  }
}
