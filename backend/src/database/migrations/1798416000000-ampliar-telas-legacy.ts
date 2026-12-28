import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AmpliarTelasLegacy1798416000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const tabla of ['TELAS', 'USERS']) {
      if (!(await queryRunner.hasTable(tabla))) {
        throw new Error(`Falta ${tabla}; aplicar las migraciones anteriores.`);
      }
    }
    for (const columna of [
      'USO',
      'FACTOR_CONVERSION',
      'ID_USUARIO_ALTA',
      'FECHA_ALTA',
    ]) {
      if (await queryRunner.hasColumn('TELAS', columna)) {
        throw new Error(
          `TELAS.${columna} ya existe; revisar el esquema antes de migrar.`,
        );
      }
    }
    const objetos = (await queryRunner.query(`
      SELECT CONSTRAINT_NAME AS NOMBRE FROM USER_CONSTRAINTS
      WHERE CONSTRAINT_NAME IN ('CK_TELAS_USO', 'CK_TELAS_CONVERSION', 'CK_TELAS_AUTORIA', 'FK_TELAS_USUARIO_ALTA')
      UNION ALL
      SELECT INDEX_NAME AS NOMBRE FROM USER_INDEXES WHERE INDEX_NAME = 'IX_TELAS_USUARIO_ALTA'
    `)) as unknown[];
    if (objetos.length)
      throw new Error(
        'Ya existen objetos de KAN-60; revisar el esquema antes de migrar.',
      );

    // Sin valores por defecto: los registros anteriores conservan su información desconocida.
    await queryRunner.query(`ALTER TABLE TELAS ADD (
      USO VARCHAR2(11 CHAR),
      FACTOR_CONVERSION NUMBER(15,6),
      ID_USUARIO_ALTA NUMBER,
      FECHA_ALTA TIMESTAMP(6) WITH TIME ZONE,
      CONSTRAINT CK_TELAS_USO CHECK (USO IN ('principal', 'complemento', 'ambas')),
      CONSTRAINT CK_TELAS_CONVERSION CHECK (FACTOR_CONVERSION > 0),
      CONSTRAINT CK_TELAS_AUTORIA CHECK (
        (ID_USUARIO_ALTA IS NULL AND FECHA_ALTA IS NULL) OR
        (ID_USUARIO_ALTA IS NOT NULL AND FECHA_ALTA IS NOT NULL)
      ),
      CONSTRAINT FK_TELAS_USUARIO_ALTA FOREIGN KEY (ID_USUARIO_ALTA) REFERENCES USERS (ID)
    )`);
    await queryRunner.query(
      'CREATE INDEX IX_TELAS_USUARIO_ALTA ON TELAS (ID_USUARIO_ALTA)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const restriccion of [
      'CK_TELAS_USO',
      'CK_TELAS_CONVERSION',
      'CK_TELAS_AUTORIA',
      'FK_TELAS_USUARIO_ALTA',
    ]) {
      await queryRunner.query(
        `ALTER TABLE TELAS DROP CONSTRAINT ${restriccion}`,
      );
    }
    await queryRunner.query('DROP INDEX IX_TELAS_USUARIO_ALTA');
    await queryRunner.query(
      'ALTER TABLE TELAS DROP (USO, FACTOR_CONVERSION, ID_USUARIO_ALTA, FECHA_ALTA)',
    );
  }
}
