import type { MigrationInterface, QueryRunner } from 'typeorm';

type RegistroActivo = { ID: number; ACTIVE: number };

export class ConfigurarAdmin1798329500000 implements MigrationInterface {
  transaction = true;

  private async obtenerRol(queryRunner: QueryRunner): Promise<RegistroActivo> {
    const roles = (await queryRunner.query(
      'SELECT ID, ACTIVE FROM ROLES WHERE UPPER(CODE) = :1 FOR UPDATE',
      ['ADMIN'],
    )) as RegistroActivo[];
    if (roles.length === 0) {
      await queryRunner.query(
        'INSERT INTO ROLES (CODE, ACTIVE) VALUES (:1, 1)',
        ['Admin'],
      );
      return this.obtenerRol(queryRunner);
    }
    if (roles.length !== 1) {
      throw new Error('Debe existir un único rol Admin antes de migrar.');
    }
    if (roles[0].ACTIVE !== 1) {
      throw new Error(
        'El rol Admin debe estar activo; no se reactiva automáticamente.',
      );
    }
    return roles[0];
  }

  async up(queryRunner: QueryRunner): Promise<void> {
    const rol = await this.obtenerRol(queryRunner);
    const usuarios = (await queryRunner.query(
      'SELECT ID, ACTIVE FROM USERS WHERE UPPER(LOGIN_NAME) = :1 FOR UPDATE',
      ['ADMIN'],
    )) as RegistroActivo[];
    if (usuarios.length > 1) {
      throw new Error(
        'Existe más de un usuario con nombre admin; revisar antes de migrar.',
      );
    }
    const usuario = usuarios[0];
    if (!usuario) return;
    if (usuario.ACTIVE !== 1) {
      throw new Error(
        'El usuario admin debe estar activo; no se reactiva automáticamente.',
      );
    }
    const vinculos = (await queryRunner.query(
      'SELECT ACTIVE FROM USER_ROLES WHERE USER_ID = :1 AND ROLE_ID = :2 FOR UPDATE',
      [usuario.ID, rol.ID],
    )) as { ACTIVE: number }[];
    if (vinculos.some((vinculo) => vinculo.ACTIVE !== 1)) {
      throw new Error(
        'El vínculo de admin con el rol Admin está desactivado; revisar antes de migrar.',
      );
    }
    if (vinculos.length === 0) {
      await queryRunner.query(
        'INSERT INTO USER_ROLES (USER_ID, ROLE_ID, ACTIVE) VALUES (:1, :2, 1)',
        [usuario.ID, rol.ID],
      );
    }
  }

  down(): Promise<void> {
    // No hay información persistida que distinga roles o vínculos previos de los creados aquí.
    return Promise.reject(
      new Error(
        'La configuración de Admin requiere una reversión explícita para conservar roles y vínculos existentes.',
      ),
    );
  }
}
