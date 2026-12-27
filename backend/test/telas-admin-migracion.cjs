const assert = require('node:assert/strict');
const {
  ConfigurarAdmin1798329500000,
} = require('../dist/database/migrations/1798329500000-configurar-admin');
const {
  PermisosAdminTelasColores1798329600001,
} = require('../dist/database/migrations/1798329600001-permisos-admin-telas-colores');
const {
  PERMISOS_TELAS,
  PERMISOS_COLORES,
} = require('../dist/telas/telas.permissions');

module.exports = async function verificarAdmin(base) {
  const anteriores = base.migrations;
  const configurar = new ConfigurarAdmin1798329500000();
  const asignar = new PermisosAdminTelasColores1798329600001();
  const capturarPermisos = () =>
    base.query(
      'SELECT * FROM ROLE_PERMISSIONS ORDER BY ROLE_ID, PERMISSION_ID',
    );
  const capturarVinculos = () =>
    base.query('SELECT * FROM USER_ROLES ORDER BY USER_ID, ROLE_ID');
  const historial = () =>
    base.query('SELECT * FROM "migrations" ORDER BY "id"');
  try {
    await base.query(
      "INSERT INTO USERS (ID, LOGIN_NAME, PASSWORD_HASH) VALUES (101, 'admin', 'hash-de-prueba')",
    );
    await base.query("INSERT INTO ROLES (ID, CODE) VALUES (102, 'LECTOR')");
    const [{ ID: idPermiso }] = await base.query(
      'SELECT ID FROM PERMISSIONS WHERE CODE = :1',
      [PERMISOS_TELAS.consultar],
    );
    await base.query(
      'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID) VALUES (102, :1)',
      [idPermiso],
    );
    const usuariosPrevios = await base.query('SELECT * FROM USERS ORDER BY ID');
    const permisosPrevios = await capturarPermisos();
    const rolesPrevios = await base.query('SELECT * FROM ROLES ORDER BY ID');
    const catalogo = await base.query('SELECT * FROM PERMISSIONS ORDER BY ID');

    base.migrations = [configurar];
    assert.equal((await base.runMigrations()).length, 1);
    const [{ ID: idAdmin, ACTIVE: activo }] = await base.query(
      "SELECT ID, ACTIVE FROM ROLES WHERE CODE = 'Admin'",
    );
    assert.equal(activo, 1);
    const vinculos = await capturarVinculos();
    assert.deepEqual(
      vinculos.filter((fila) => fila.USER_ID === 101),
      [{ USER_ID: 101, ROLE_ID: idAdmin, ACTIVE: 1 }],
    );
    assert.deepEqual(await capturarPermisos(), permisosPrevios);
    assert.deepEqual(
      await base.query('SELECT * FROM ROLES WHERE ID <> :1 ORDER BY ID', [
        idAdmin,
      ]),
      rolesPrevios,
    );
    await base.transaction(async (manager) =>
      configurar.up(manager.queryRunner),
    );
    assert.deepEqual(await capturarVinculos(), vinculos);

    await base.query(
      'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID) VALUES (:1, 100)',
      [idAdmin],
    );
    const previas = await capturarPermisos();
    const historialPrevio = await historial();
    base.migrations = [asignar];
    await base.query(
      'INSERT INTO ROLE_PERMISSIONS (ROLE_ID, PERMISSION_ID, ACTIVE) VALUES (:1, :2, 0)',
      [idAdmin, idPermiso],
    );
    const conAsignacionInactiva = await capturarPermisos();
    await assert.rejects(base.runMigrations(), /estado previo/);
    assert.deepEqual(await capturarPermisos(), conAsignacionInactiva);
    assert.deepEqual(await historial(), historialPrevio);
    await base.query(
      'DELETE FROM ROLE_PERMISSIONS WHERE ROLE_ID = :1 AND PERMISSION_ID = :2',
      [idAdmin, idPermiso],
    );

    assert.equal((await base.runMigrations()).length, 1);
    const efectivos = await base.query(
      "SELECT P.CODE FROM USERS U JOIN USER_ROLES UR ON UR.USER_ID = U.ID JOIN ROLES R ON R.ID = UR.ROLE_ID JOIN ROLE_PERMISSIONS RP ON RP.ROLE_ID = R.ID JOIN PERMISSIONS P ON P.ID = RP.PERMISSION_ID WHERE U.LOGIN_NAME = 'admin' AND U.ACTIVE = 1 AND UR.ACTIVE = 1 AND R.ACTIVE = 1 AND RP.ACTIVE = 1 AND P.ACTIVE = 1",
    );
    assert.deepEqual(
      efectivos.map((fila) => fila.CODE).sort(),
      [
        'PRUEBA',
        ...Object.values(PERMISOS_TELAS),
        ...Object.values(PERMISOS_COLORES),
      ].sort(),
    );
    assert.deepEqual(
      (await capturarPermisos()).filter((fila) => fila.ROLE_ID !== idAdmin),
      previas.filter((fila) => fila.ROLE_ID !== idAdmin),
    );
    assert.deepEqual(await base.runMigrations(), []);
    await base.undoLastMigration();
    assert.deepEqual(await capturarPermisos(), previas);
    assert.deepEqual(await historial(), historialPrevio);
    assert.deepEqual(await capturarVinculos(), vinculos);
    assert.deepEqual(
      await base.query('SELECT * FROM USERS ORDER BY ID'),
      usuariosPrevios,
    );
    assert.deepEqual(
      await base.query('SELECT * FROM PERMISSIONS ORDER BY ID'),
      catalogo,
    );
    assert.equal((await base.runMigrations()).length, 1);
    await base.undoLastMigration();
    assert.deepEqual(await capturarPermisos(), previas);

    base.migrations = [configurar];
    await assert.rejects(base.undoLastMigration(), /reversión explícita/);
    assert.deepEqual(await historial(), historialPrevio);
    assert.deepEqual(await capturarVinculos(), vinculos);
    console.log(
      'OK: configuración de Admin independiente; 11 permisos, credenciales y otros roles conservados; reversión del módulo y nueva ejecución.',
    );
  } finally {
    base.migrations = anteriores;
  }
};
