const assert = require('node:assert/strict');

module.exports = async function verificarColores(http, consultar, idTela) {
  const ruta = `/api/telas/${idTela}/colores`;
  await http.get('/api/colores').expect(401);
  await http.get(ruta).expect(401);
  for (const body of [
    {},
    { nombre: '' },
    { nombre: '   ' },
    { nombre: 'x'.repeat(41) },
    { nombre: 1 },
    { nombre: 'x', activa: 'Y' },
  ]) {
    await consultar('post', '/api/colores').send(body).expect(400);
  }
  const { body: color } = await consultar('post', '/api/colores')
    .send({ nombre: 'API Rojo' })
    .expect(201);
  const colorRuta = `/api/colores/${color.idColor}`;
  await consultar('get', colorRuta).expect(200).expect(color);
  const lista = await consultar('get', '/api/colores').expect(200);
  assert.ok(lista.body.some((item) => item.idColor === color.idColor));
  await consultar('post', '/api/colores')
    .send({ nombre: color.nombre })
    .expect(409);
  await consultar('patch', colorRuta).send({ nombre: 'Azul' }).expect(409);
  await consultar('patch', colorRuta).send({}).expect(400);
  await consultar('get', '/api/colores/0').expect(400);
  await consultar('get', '/api/colores/99999').expect(404);
  await consultar('patch', '/api/colores/99999')
    .send({ nombre: 'No existe' })
    .expect(404);
  await consultar('delete', '/api/colores/99999').expect(404);
  await consultar('get', ruta).expect(200).expect([]);
  await consultar('get', '/api/telas/99999/colores').expect(404);
  await consultar('post', `${ruta}/99999`).expect(404);
  await consultar('post', `/api/telas/99999/colores/${color.idColor}`).expect(
    404,
  );
  await consultar('post', `${ruta}/-1`).expect(400);
  const asignaciones = await Promise.all([
    consultar('post', `${ruta}/${color.idColor}`),
    consultar('post', `${ruta}/${color.idColor}`),
  ]);
  assert.deepEqual(asignaciones.map((r) => r.status).sort(), [201, 409]);
  await consultar('get', ruta).expect(200).expect([color]);
  await consultar('delete', colorRuta).expect(409);
  const { body: segunda } = await consultar('post', '/api/telas')
    .send({
      nombre: 'API Segunda',
      unidadMedida: 'KG',
      uso: 'complemento',
      factorConversion: 3,
    })
    .expect(201);
  const segundaRuta = `/api/telas/${segunda.idTela}/colores`;
  await consultar('post', `${segundaRuta}/${color.idColor}`).expect(201);
  const cambio = await consultar('patch', colorRuta)
    .send({ nombre: 'API Rojo nuevo' })
    .expect(200);
  await consultar('get', ruta).expect(200).expect([cambio.body]);
  await consultar('get', segundaRuta).expect(200).expect([cambio.body]);
  await consultar('delete', `/api/telas/${idTela}`).expect(204);
  await consultar('get', ruta).expect(200).expect([cambio.body]);
  await consultar('delete', `${ruta}/${color.idColor}`).expect(204);
  await consultar('get', ruta).expect(200).expect([]);
  await consultar('get', segundaRuta).expect(200).expect([cambio.body]);
  await consultar('get', colorRuta).expect(200);
  await consultar('delete', `${ruta}/${color.idColor}`).expect(404);
  await consultar('delete', colorRuta).expect(409);
  await consultar('delete', `${segundaRuta}/${color.idColor}`).expect(204);
  await consultar('delete', colorRuta).expect(204);
  await consultar('get', colorRuta).expect(404);
  console.log(
    'OK: catálogo de colores, asociaciones concurrentes, colores compartidos y bajas sin pérdida de relaciones.',
  );
};
