const assert = require('node:assert/strict');
const { getRepositoryToken } = require('@nestjs/typeorm');
const { RolePermission } = require('../dist/auth/role-permission.entity');
const { Permission } = require('../dist/auth/permission.entity');
const {
  PERMISOS_TELAS,
  PERMISOS_COLORES,
} = require('../dist/telas/telas.permissions');

module.exports = async function verificarPermisos(app, consultar, idTela) {
  const asignaciones = app.get(getRepositoryToken(RolePermission));
  const permisos = app.get(getRepositoryToken(Permission));
  const consultaAsignaciones = {
    where: { roleId: 100 },
    order: { permissionId: 'ASC' },
  };
  const previas = await asignaciones.find(consultaAsignaciones);
  async function habilitar(codigos) {
    await asignaciones.update({ roleId: 100 }, { active: 0 });
    for (const code of codigos) {
      const permiso = await permisos.findOneByOrFail({ code });
      await asignaciones.update(
        { roleId: 100, permissionId: permiso.id },
        { active: 1 },
      );
    }
  }
  try {
    await habilitar([]);
    for (const [metodo, ruta] of [
      ['get', '/api/telas'],
      ['get', `/api/telas/${idTela}`],
      ['post', `/api/telas/${idTela}/conversion`],
      ['post', '/api/telas'],
      ['patch', `/api/telas/${idTela}`],
      ['delete', `/api/telas/${idTela}`],
      ['get', '/api/colores'],
      ['get', '/api/colores/1'],
      ['post', '/api/colores'],
      ['patch', '/api/colores/1'],
      ['delete', '/api/colores/1'],
      ['get', `/api/telas/${idTela}/colores`],
      ['post', `/api/telas/${idTela}/colores/1`],
      ['delete', `/api/telas/${idTela}/colores/1`],
    ])
      await consultar(metodo, ruta).expect(403);

    await habilitar([PERMISOS_TELAS.consultar]);
    await consultar('get', '/api/telas').expect(200);
    await consultar('post', '/api/telas')
      .send({ nombre: 'Prohibida', unidadMedida: 'M' })
      .expect(403);
    await consultar('get', `/api/telas/${idTela}/colores`).expect(403);
    await habilitar([PERMISOS_TELAS.modificar]);
    await consultar('patch', `/api/telas/${idTela}`)
      .send({ activa: 'N' })
      .expect(403);
    await consultar('patch', `/api/telas/${idTela}`)
      .send({ activa: 'Y' })
      .expect(403);
    await habilitar([PERMISOS_TELAS.modificar, PERMISOS_TELAS.reactivar]);
    await consultar('patch', `/api/telas/${idTela}`)
      .send({ activa: 'Y' })
      .expect(200);
    await consultar('delete', `/api/telas/${idTela}`).expect(403);
    await habilitar([PERMISOS_TELAS.consultar, PERMISOS_COLORES.consultar]);
    await consultar('get', `/api/telas/${idTela}/colores`).expect(200);
  } finally {
    for (const { roleId, permissionId, active } of previas) {
      await asignaciones.update({ roleId, permissionId }, { active });
    }
  }
  assert.deepEqual(await asignaciones.find(consultaAsignaciones), previas);
  console.log(
    'OK: usuario autenticado sin permisos recibe 403; permisos por operación y cambios de estado.',
  );
};
