const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const oracle = require('oracledb');
const { DataSource } = require('typeorm');
const { databaseOptions } = require('../dist/database/database.options');
const {
  CrearTelasColores1795219200000,
} = require('../dist/database/migrations/1795219200000-crear-telas-colores');
const {
  PermisosAdminTelasColores1798329600001,
} = require('../dist/database/migrations/1798329600001-permisos-admin-telas-colores');
const {
  ConfigurarAdmin1798329500000,
} = require('../dist/database/migrations/1798329500000-configurar-admin');
const {
  AmpliarTelasLegacy1798416000000,
} = require('../dist/database/migrations/1798416000000-ampliar-telas-legacy');

async function verificar() {
  const usuario = `P01_PRUEBA_${randomBytes(5).toString('hex').toUpperCase()}`;
  const clave = `Prueba_${randomBytes(18).toString('hex')}`;
  const opciones = databaseOptions();
  const admin = await oracle.getConnection({
    user: 'system',
    password: process.env.ORACLE_PWD,
    connectString: opciones.connectString,
  });
  let creado = false;
  let base;
  try {
    await admin.execute(`CREATE USER ${usuario} IDENTIFIED BY "${clave}"`);
    creado = true;
    await admin.execute(
      `GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE, UNLIMITED TABLESPACE TO ${usuario}`,
    );
    base = new DataSource({ ...opciones, username: usuario, password: clave });
    await base.initialize();
    base.migrations = base.migrations.filter(
      (m) =>
        !(m instanceof CrearTelasColores1795219200000) &&
        !(m instanceof AmpliarTelasLegacy1798416000000) &&
        !(m instanceof ConfigurarAdmin1798329500000) &&
        !(m instanceof PermisosAdminTelasColores1798329600001),
    );
    await base.runMigrations();
    await base.query(
      "INSERT INTO USERS (ID, LOGIN_NAME, PASSWORD_HASH) VALUES (100, 'prueba', 'hash-de-prueba')",
    );
    await base.query("INSERT INTO ROLES (ID, CODE) VALUES (100, 'PRUEBA')");
    await base.query(
      "INSERT INTO PERMISSIONS (ID, CODE) VALUES (100, 'PRUEBA')",
    );
    await base.query(
      'INSERT INTO USER_ROLES (USER_ID, ROLE_ID) VALUES (100, 100)',
    );
    await base.query(
      'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID) VALUES (100, 100)',
    );
    const {
      PERMISOS_TELAS,
      PERMISOS_COLORES,
    } = require('../dist/telas/telas.permissions');
    for (const codigo of [
      ...Object.values(PERMISOS_TELAS),
      ...Object.values(PERMISOS_COLORES),
    ]) {
      await base.query(
        'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID) SELECT 100, ID FROM PERMISSIONS WHERE CODE = :1',
        [codigo],
      );
    }
    await base.query(
      "INSERT INTO AUTH_SESSIONS (ID, USER_ID, REFRESH_TOKEN_HASH, EXPIRES_AT) VALUES ('sesion-prueba', 100, 'hash-prueba', :1)",
      [new Date(Date.now() + 3600000)],
    );
    for (const tabla of ['MF_USERS', 'MF_ROLES', 'MF_PERMISSIONS']) {
      await base.query(
        `CREATE TABLE ${tabla} (ID NUMBER PRIMARY KEY, MARCA VARCHAR2(20 CHAR) NOT NULL)`,
      );
      await base.query(`INSERT INTO ${tabla} VALUES (100, 'conservar')`);
    }
    await require('./telas-admin-migracion.cjs')(base);
    const protegidas = [
      'USERS',
      'ROLES',
      'PERMISSIONS',
      'USER_ROLES',
      'ROLE_PERMISSIONS',
      'AUTH_SESSIONS',
      'MF_USERS',
      'MF_ROLES',
      'MF_PERMISSIONS',
    ];
    async function capturarSeguridad() {
      const resultado = {};
      for (const tabla of protegidas) {
        resultado[tabla] = {
          datos: await base.query(`SELECT * FROM ${tabla}`),
          columnas: await base.query(
            'SELECT COLUMN_NAME, DATA_TYPE, DATA_LENGTH, DATA_PRECISION, DATA_SCALE, NULLABLE, DATA_DEFAULT FROM USER_TAB_COLUMNS WHERE TABLE_NAME = :1 ORDER BY COLUMN_ID',
            [tabla],
          ),
          restricciones: await base.query(
            'SELECT CONSTRAINT_NAME, CONSTRAINT_TYPE, STATUS, SEARCH_CONDITION, R_CONSTRAINT_NAME, DELETE_RULE FROM USER_CONSTRAINTS WHERE TABLE_NAME = :1 ORDER BY CONSTRAINT_NAME',
            [tabla],
          ),
          indices: await base.query(
            'SELECT INDEX_NAME, UNIQUENESS, STATUS FROM USER_INDEXES WHERE TABLE_NAME = :1 ORDER BY INDEX_NAME',
            [tabla],
          ),
        };
      }
      resultado.historial = await base.query(
        'SELECT * FROM "migrations" WHERE "name" NOT IN (:1, :2) ORDER BY "id"',
        ['CrearTelasColores1795219200000', 'AmpliarTelasLegacy1798416000000'],
      );
      return resultado;
    }
    const seguridad = await capturarSeguridad();
    base.migrations = [new CrearTelasColores1795219200000()];
    for (const tabla of [
      'MF_FABRICS',
      'MF_FABRIC_COLORS',
      'TELAS',
      'COLORES',
      'TELA_COLOR',
    ]) {
      await base.query(`CREATE TABLE ${tabla} (MARCA NUMBER)`);
      await base.query(`INSERT INTO ${tabla} VALUES (123)`);
      await assert.rejects(
        base.runMigrations(),
        /ya existe; revisar el esquema/,
      );
      assert.deepEqual(await base.query(`SELECT MARCA FROM ${tabla}`), [
        { MARCA: 123 },
      ]);
      assert.equal(
        (
          await base.query(
            "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME IN ('MF_FABRICS','MF_FABRIC_COLORS','TELAS','COLORES','TELA_COLOR')",
          )
        ).length,
        1,
      );
      assert.equal(
        (
          await base.query('SELECT * FROM "migrations" WHERE "name" = :1', [
            'CrearTelasColores1795219200000',
          ])
        ).length,
        0,
      );
      await base.query(`DROP TABLE ${tabla} PURGE`);
    }
    await base.runMigrations();
    assert.deepEqual(await base.runMigrations(), []);
    const columnas = await base.query(
      "SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, DATA_PRECISION, DATA_SCALE, CHAR_LENGTH, CHAR_USED, NULLABLE, IDENTITY_COLUMN FROM USER_TAB_COLUMNS WHERE TABLE_NAME IN ('TELAS','COLORES','TELA_COLOR') ORDER BY TABLE_NAME, COLUMN_ID",
    );
    assert.equal(columnas.length, 9);
    for (const [tabla, columna, tipo, precision, escala, largo, nulo] of [
      ['TELAS', 'ID_TELA', 'NUMBER', 19, 0, 0, 'N'],
      ['TELAS', 'NOMBRE', 'VARCHAR2', null, null, 120, 'N'],
      ['TELAS', 'UNIDAD_MEDIDA', 'VARCHAR2', null, null, 5, 'N'],
      ['TELAS', 'ANCHO_REFERENCIA_CM', 'NUMBER', 16, 3, 0, 'Y'],
      ['TELAS', 'ACTIVA', 'CHAR', null, null, 1, 'N'],
      ['COLORES', 'ID_COLOR', 'NUMBER', 19, 0, 0, 'N'],
      ['COLORES', 'NOMBRE', 'VARCHAR2', null, null, 40, 'N'],
      ['TELA_COLOR', 'ID_TELA', 'NUMBER', 19, 0, 0, 'N'],
      ['TELA_COLOR', 'ID_COLOR', 'NUMBER', 19, 0, 0, 'N'],
    ]) {
      const c = columnas.find(
        (c) => c.TABLE_NAME === tabla && c.COLUMN_NAME === columna,
      );
      assert.ok(c, `${tabla}.${columna}`);
      assert.deepEqual(
        [
          c.DATA_TYPE,
          c.DATA_PRECISION,
          c.DATA_SCALE,
          c.CHAR_LENGTH,
          c.NULLABLE,
        ],
        [tipo, precision, escala, largo, nulo],
      );
      if (tipo === 'VARCHAR2') assert.equal(c.CHAR_USED, 'C');
      assert.equal(
        c.IDENTITY_COLUMN,
        columna.startsWith('ID_') && tabla !== 'TELA_COLOR' ? 'YES' : 'NO',
      );
    }
    const restricciones = await base.query(
      "SELECT CONSTRAINT_NAME, CONSTRAINT_TYPE, STATUS FROM USER_CONSTRAINTS WHERE TABLE_NAME IN ('TELAS','COLORES','TELA_COLOR')",
    );
    for (const [nombre, tipo] of Object.entries({
      PK_TELAS: 'P',
      UQ_TELAS_1: 'U',
      CK_TELAS_1: 'C',
      CK_TELAS_2: 'C',
      PK_COLORES: 'P',
      UQ_COLORES_1: 'U',
      PK_TELA_COLOR: 'P',
      FK_TELA_COLOR_1: 'R',
      FK_TELA_COLOR_2: 'R',
    })) {
      assert.ok(
        restricciones.some(
          (c) =>
            c.CONSTRAINT_NAME === nombre &&
            c.CONSTRAINT_TYPE === tipo &&
            c.STATUS === 'ENABLED',
        ),
        nombre,
      );
    }
    assert.deepEqual(
      await base.query(
        "SELECT COLUMN_NAME FROM USER_CONS_COLUMNS WHERE CONSTRAINT_NAME = 'PK_TELA_COLOR' ORDER BY POSITION",
      ),
      [{ COLUMN_NAME: 'ID_TELA' }, { COLUMN_NAME: 'ID_COLOR' }],
    );
    assert.deepEqual(
      await base.query(
        "SELECT COLUMN_NAME FROM USER_IND_COLUMNS WHERE INDEX_NAME = 'IX_TELA_COLOR_2' ORDER BY COLUMN_POSITION",
      ),
      [{ COLUMN_NAME: 'ID_COLOR' }],
    );
    await base.query(
      "INSERT INTO TELAS (ID_TELA, NOMBRE, UNIDAD_MEDIDA) VALUES (100, 'Jersey', 'M')",
    );
    await base.query(
      "INSERT INTO TELAS (ID_TELA, NOMBRE, UNIDAD_MEDIDA, ANCHO_REFERENCIA_CM) VALUES (101, 'Algodón', 'KG', 150.125)",
    );
    await base.query(
      "INSERT INTO COLORES (ID_COLOR, NOMBRE) VALUES (100, 'Azul')",
    );
    await base.query('INSERT INTO TELA_COLOR VALUES (100, 100)');
    await base.query('INSERT INTO TELA_COLOR VALUES (101, 100)');
    assert.deepEqual(
      await base.query(
        'SELECT ACTIVA, ANCHO_REFERENCIA_CM FROM TELAS WHERE ID_TELA = 100',
      ),
      [{ ACTIVA: 'Y', ANCHO_REFERENCIA_CM: null }],
    );
    for (const [sql, codigo] of [
      ["INSERT INTO TELAS (NOMBRE, UNIDAD_MEDIDA) VALUES ('Jersey', 'M')", 1],
      ["INSERT INTO COLORES (NOMBRE) VALUES ('Azul')", 1],
      ['INSERT INTO TELA_COLOR VALUES (100, 100)', 1],
      ['INSERT INTO TELA_COLOR VALUES (999, 100)', 2291],
      ['INSERT INTO TELA_COLOR VALUES (100, 999)', 2291],
      ["UPDATE TELAS SET UNIDAD_MEDIDA = 'X' WHERE ID_TELA = 100", 2290],
      ["UPDATE TELAS SET ACTIVA = 'X' WHERE ID_TELA = 100", 2290],
      ['DELETE FROM TELAS WHERE ID_TELA = 100', 2292],
      ['DELETE FROM COLORES WHERE ID_COLOR = 100', 2292],
      ["INSERT INTO TELAS (UNIDAD_MEDIDA) VALUES ('M')", 1400],
      ['INSERT INTO COLORES (NOMBRE) VALUES (NULL)', 1400],
    ]) {
      await assert.rejects(
        base.query(sql),
        (e) => e.driverError?.errorNum === codigo,
        sql,
      );
    }
    assert.deepEqual(await capturarSeguridad(), seguridad);
    base.migrations = [
      new CrearTelasColores1795219200000(),
      new AmpliarTelasLegacy1798416000000(),
    ];
    await base.runMigrations();
    await require('./telas-api.cjs')(base.options);
    assert.deepEqual(await capturarSeguridad(), seguridad);
    await base.undoLastMigration();
    await base.undoLastMigration();
    assert.equal(
      (
        await base.query(
          "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME IN ('TELAS','COLORES','TELA_COLOR')",
        )
      ).length,
      0,
    );
    assert.deepEqual(await capturarSeguridad(), seguridad);
    await base.runMigrations();
    assert.equal(
      (
        await base.query(
          "SELECT TABLE_NAME FROM USER_TABLES WHERE TABLE_NAME IN ('TELAS','COLORES','TELA_COLOR')",
        )
      ).length,
      3,
    );
    assert.deepEqual(await capturarSeguridad(), seguridad);
    console.log(
      'OK: estructura, restricciones, índices, tablas preexistentes, colores compartidos, reversión y nueva ejecución.',
    );
    console.log('OK: datos, estructura e historial de seguridad conservados.');
  } finally {
    try {
      if (base?.isInitialized) await base.destroy();
    } finally {
      try {
        if (creado) {
          await admin.execute(`DROP USER ${usuario} CASCADE`);
          console.log('Esquema temporal eliminado.');
        }
      } finally {
        await admin.close();
      }
    }
  }
}

verificar().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
