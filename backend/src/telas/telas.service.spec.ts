import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import { TelasService } from './telas.service';

describe('Búsqueda de telas', () => {
  const telas = [{ idTela: 1, nombre: 'Jersey', activa: 'Y' }];
  const query = {
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(telas),
  };
  const repository = {
    createQueryBuilder: jest.fn().mockReturnValue(query),
  };
  const service = new TelasService(repository as unknown as Repository<Tela>);

  beforeEach(() => jest.clearAllMocks());

  it('conserva el listado completo cuando no se envían filtros', async () => {
    await expect(service.listar()).resolves.toEqual(telas);
    expect(query.andWhere).not.toHaveBeenCalled();
    expect(query.orderBy).toHaveBeenCalledWith('tela.nombre', 'ASC');
    expect(query.addOrderBy).toHaveBeenCalledWith('tela.idTela', 'ASC');
  });

  it('combina texto parcial, mayúsculas y estado mediante parámetros', async () => {
    await service.listar({ buscar: '  JERSEY  ', activa: 'N' });
    expect(query.andWhere).toHaveBeenCalledWith(
      "LOWER(tela.nombre) LIKE :buscar ESCAPE '\\'",
      { buscar: '%jersey%' },
    );
    expect(query.andWhere).toHaveBeenCalledWith('tela.activa = :activa', {
      activa: 'N',
    });
  });

  it('busca % y _ como texto literal y no como comodines de Oracle', async () => {
    await service.listar({ buscar: '10%_A\\B' });
    expect(query.andWhere).toHaveBeenCalledWith(expect.any(String), {
      buscar: '%10\\%\\_a\\\\b%',
    });
  });

  it('mantiene las comillas del texto fuera de la expresión SQL', async () => {
    await service.listar({ buscar: "x' OR 1=1 --" });
    expect(query.andWhere).toHaveBeenCalledWith(
      "LOWER(tela.nombre) LIKE :buscar ESCAPE '\\'",
      { buscar: "%x' or 1=1 --%" },
    );
  });

  it.each([
    { buscar: ['Jersey', 'Modal'] },
    { buscar: { nombre: 'Jersey' } },
    { buscar: 'x'.repeat(121) },
    { activa: 'true' },
    { filtro: 'Jersey' },
  ])('rechaza filtros inválidos antes de consultar Oracle: %p', (consulta) => {
    expect(() => service.listar(consulta as never)).toThrow(
      BadRequestException,
    );
    expect(repository.createQueryBuilder).not.toHaveBeenCalled();
  });
});
