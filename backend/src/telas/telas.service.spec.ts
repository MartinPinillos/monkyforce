import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import type { Repository } from 'typeorm';
import { Tela } from './tela.entity';
import { TelasService } from './telas.service';
import { PERMISOS_COLORES, PERMISOS_TELAS } from './telas.permissions';

describe('Búsqueda de telas', () => {
  const telas = [
    {
      idTela: 1,
      nombre: 'Jersey',
      activa: 'Y',
      unidadMedida: 'M',
      uso: null,
      factorConversion: null,
      anchoReferenciaCm: null,
      fechaAlta: null,
    },
  ];
  const query = {
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(telas),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
  };
  const repository = {
    createQueryBuilder: jest.fn().mockReturnValue(query),
  };
  const service = new TelasService(repository as unknown as Repository<Tela>);

  beforeEach(() => jest.clearAllMocks());

  it('conserva el listado completo cuando no se envían filtros', async () => {
    await expect(service.listar()).resolves.toEqual([
      expect.objectContaining(telas[0]),
    ]);
    expect(query.andWhere).not.toHaveBeenCalled();
    expect(query.orderBy).toHaveBeenCalledWith('tela.nombre', 'ASC');
    expect(query.addOrderBy).toHaveBeenCalledWith('tela.idTela', 'ASC');
  });

  it('expone los datos pendientes sin inventar uso, conversión ni autoría', async () => {
    const [tela] = await service.listar();
    expect(tela.informacionCompleta).toBe(false);
    expect(tela.camposPendientes).toEqual(['uso', 'factorConversion']);
    expect(tela.autorAlta).toBeNull();
    expect(tela.unidadConversion).toBe('kg/m');
  });

  it('solo selecciona la identificación pública del autor', async () => {
    await service.listar();
    expect(query.addSelect).toHaveBeenCalledWith([
      'autor.id',
      'autor.loginName',
    ]);
  });

  it('combina texto parcial, mayúsculas y estado mediante parámetros', async () => {
    await service.listar({
      buscar: '  JERSEY  ',
      activa: 'N',
      uso: 'principal',
    });
    expect(query.andWhere).toHaveBeenCalledWith(
      "LOWER(tela.nombre) LIKE :buscar ESCAPE '\\'",
      { buscar: '%jersey%' },
    );
    expect(query.andWhere).toHaveBeenCalledWith('tela.activa = :activa', {
      activa: 'N',
    });
    expect(query.andWhere).toHaveBeenCalledWith('tela.uso = :uso', {
      uso: 'principal',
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
    { uso: 'todas' },
    { uso: ['principal', 'ambas'] },
  ])('rechaza filtros inválidos antes de consultar Oracle: %p', (consulta) => {
    expect(() => service.listar(consulta as never)).toThrow(
      BadRequestException,
    );
    expect(repository.createQueryBuilder).not.toHaveBeenCalled();
  });
});

describe('Permisos del alta conjunta', () => {
  const transaction = jest.fn();
  const servicio = new TelasService({
    manager: { transaction },
  } as unknown as Repository<Tela>);
  const permisos = [
    PERMISOS_TELAS.crear,
    PERMISOS_TELAS.asignarColor,
    PERMISOS_COLORES.crear,
  ];
  const dto = {
    nombre: 'Jersey',
    unidadMedida: 'KG' as const,
    uso: 'principal' as const,
    factorConversion: 3,
    colores: [{ idColor: 1 }, { nombre: 'Rojo' }],
  };

  it.each(permisos)(
    'rechaza el alta antes de escribir si falta %s',
    async (faltante) => {
      const usuario: AuthUser = {
        id: 1,
        loginName: 'prueba',
        roles: [],
        permissions: permisos.filter((p) => p !== faltante),
      };
      await expect(servicio.crear(dto, usuario)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(transaction).not.toHaveBeenCalled();
    },
  );
});

describe('Edición de la conversión', () => {
  const anterior = {
    idTela: 1,
    nombre: 'Jersey',
    unidadMedida: 'M',
    activa: 'Y',
    uso: 'principal',
    factorConversion: 0.25,
    anchoReferenciaCm: null,
    fechaAlta: new Date('2026-12-27T12:00:00Z'),
    autorAlta: { id: 2, loginName: 'admin', passwordHash: 'privado' },
  };
  const query = {
    where: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const repository = {
    createQueryBuilder: jest.fn().mockReturnValue(query),
    update: jest.fn(),
    manager: { transaction: jest.fn() },
  };
  const servicio = new TelasService(repository as unknown as Repository<Tela>);

  beforeEach(() => {
    jest.clearAllMocks();
    query.getOne.mockReset();
    repository.manager.transaction.mockImplementation(
      (operacion: (manager: unknown) => Promise<unknown>) =>
        operacion({ getRepository: () => repository }),
    );
    query.getOne.mockResolvedValueOnce(anterior);
  });

  it('impide reinterpretar un factor anterior al cambiar la unidad', async () => {
    await expect(
      servicio.modificar(1, { unidadMedida: 'KG' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('permite indicar una conversión aún desconocida al cambiar la unidad', async () => {
    query.getOne.mockResolvedValueOnce({
      ...anterior,
      unidadMedida: 'KG',
      factorConversion: null,
    });
    const resultado = await servicio.modificar(1, {
      unidadMedida: 'KG',
      factorConversion: null,
    });
    expect(resultado.unidadConversion).toBe('m/kg');
    expect(resultado.informacionCompleta).toBe(false);
    expect(resultado.camposPendientes).toEqual(['factorConversion']);
  });

  it('conserva la autoría al editar y nunca devuelve credenciales', async () => {
    query.getOne.mockResolvedValueOnce({ ...anterior, factorConversion: 0.5 });
    const resultado = await servicio.modificar(1, { factorConversion: 0.5 });
    expect(resultado.autorAlta).toEqual({ id: 2, loginName: 'admin' });
    expect(resultado.fechaAlta).toEqual(anterior.fechaAlta);
    expect(JSON.stringify(resultado)).not.toContain('privado');
    expect(resultado.factorConversion).toBe(0.5);
  });
});
