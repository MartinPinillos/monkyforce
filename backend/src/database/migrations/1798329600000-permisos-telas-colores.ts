import type { MigrationInterface, QueryRunner } from 'typeorm';

// El catálogo de esta migración es fijo: no depende de constantes mutables de la API.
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

export class PermisosTelasColores1798329600000 implements MigrationInterface {
  // Solo DML: ante un duplicado o una FK, Oracle revierte toda la operación.
  transaction = true;

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const codigo of CODIGOS) {
      await queryRunner.query(
        'INSERT INTO PERMISSIONS (CODE, ACTIVE) VALUES (:1, 1)',
        [codigo],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const codigo of CODIGOS) {
      // La FK impide retirar permisos asignados a roles; no se revocan accesos.
      await queryRunner.query('DELETE FROM PERMISSIONS WHERE CODE = :1', [
        codigo,
      ]);
    }
  }
}
