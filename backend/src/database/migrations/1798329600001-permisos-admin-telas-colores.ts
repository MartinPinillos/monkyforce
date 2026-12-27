import type { MigrationInterface, QueryRunner } from 'typeorm';

const CODIGOS = [
  'telas:consultar',
  'telas:crear',
  'telas:modificar',
  'telas:desactivar',
  'telas:reactivar',
  'telas:colores:asignar',
  'telas:colores:quitar',
  'colores:consultar',
  'colores:crear',
  'colores:modificar',
  'colores:eliminar',
];
const PARAMETROS = CODIGOS.map((_, indice) => `:${indice + 1}`).join(', ');

type Rol = { ID: number; ACTIVE: number };
type Permiso = { ID: number; ACTIVE: number };

export class PermisosAdminTelasColores1798329600001 implements MigrationInterface {
  transaction = true;

  private async obtenerAdmin(queryRunner: QueryRunner): Promise<Rol> {
    const roles = (await queryRunner.query(
      'SELECT ID, ACTIVE FROM ROLES WHERE UPPER(CODE) = :1 FOR UPDATE',
      ['ADMIN'],
    )) as Rol[];
    if (roles.length !== 1) {
      throw new Error('Debe existir un único rol Admin antes de migrar.');
    }
    return roles[0];
  }

  async up(queryRunner: QueryRunner): Promise<void> {
    const admin = await this.obtenerAdmin(queryRunner);
    if (admin.ACTIVE !== 1) {
      throw new Error('El rol Admin debe estar activo antes de migrar.');
    }

    const permisos = (await queryRunner.query(
      `SELECT ID, ACTIVE FROM PERMISSIONS WHERE CODE IN (${PARAMETROS}) FOR UPDATE`,
      CODIGOS,
    )) as Permiso[];
    if (
      permisos.length !== CODIGOS.length ||
      permisos.some((permiso) => permiso.ACTIVE !== 1)
    ) {
      throw new Error(
        'Deben existir los 11 permisos activos de telas y colores.',
      );
    }

    const asignaciones = (await queryRunner.query(
      `SELECT PERMISSION_ID FROM ROLE_PERMISSIONS WHERE ROLE_ID = :1 AND PERMISSION_ID IN (${permisos.map((_, indice) => `:${indice + 2}`).join(', ')})`,
      [admin.ID, ...permisos.map((permiso) => permiso.ID)],
    )) as { PERMISSION_ID: number }[];
    // La reversión solo puede retirar asignaciones creadas por esta migración.
    if (asignaciones.length > 0) {
      throw new Error(
        'Admin ya tiene asignaciones de telas o colores; revisarlas antes de migrar para conservar su estado previo.',
      );
    }

    for (const permiso of permisos) {
      await queryRunner.query(
        'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID, ACTIVE) VALUES (:1, :2, 1)',
        [admin.ID, permiso.ID],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Se conservan el rol y los vínculos de usuarios; solo se retiran los permisos del módulo.
    const admin = await this.obtenerAdmin(queryRunner);
    const parametros = CODIGOS.map((_, indice) => `:${indice + 2}`).join(', ');
    await queryRunner.query(
      `DELETE FROM ROLE_PERMISSIONS WHERE ROLE_ID = :1 AND PERMISSION_ID IN (SELECT ID FROM PERMISSIONS WHERE CODE IN (${parametros}))`,
      [admin.ID, ...CODIGOS],
    );
  }
}
