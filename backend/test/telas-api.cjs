const assert = require('node:assert/strict');
const request = require('supertest');
const { Test } = require('@nestjs/testing');
const { TypeOrmModule } = require('@nestjs/typeorm');
const { TelasModule } = require('../dist/telas/telas.module');
const { AuthTokenService } = require('../dist/auth/auth-token.service');
const { configureHttpSecurity } = require('../dist/http-security');

module.exports = async function verificarApi(opciones) {
  const modulo = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(opciones), TelasModule],
  }).compile();
  const app = modulo.createNestApplication();
  configureHttpSecurity(app);
  await app.init();
  try {
    const tokens = await app
      .get(AuthTokenService)
      .generarTokens(100, 'sesion-prueba');
    const http = request(app.getHttpServer());
    const consultar = (metodo, ruta) =>
      http[metodo](ruta)
        .set('Cookie', `mf_access=${tokens.accessToken}`)
        .set('Origin', process.env.WEB_APP || 'http://localhost:4200');
    await http.get('/api/telas').expect(401);
    await http.post('/api/telas').send({}).expect(403);
    await http
      .post('/api/telas')
      .set('Origin', process.env.WEB_APP || 'http://localhost:4200')
      .send({})
      .expect(401);
    const { body: tela } = await consultar('post', '/api/telas')
      .send({
        nombre: 'API Jersey',
        unidadMedida: 'M',
        uso: 'principal',
        factorConversion: 0.25,
      })
      .expect(201);
    assert.ok(tela.idTela > 0);
    assert.equal(tela.activa, 'Y');
    assert.equal(tela.anchoReferenciaCm, null);
    const ruta = `/api/telas/${tela.idTela}`;
    await consultar('get', ruta).expect(200).expect(tela);
    const lista = await consultar('get', '/api/telas').expect(200);
    assert.ok(lista.body.some((item) => item.idTela === tela.idTela));
    await consultar('get', '/api/telas?buscar=api%20JERSEY&activa=Y')
      .expect(200)
      .expect([tela]);
    await consultar('get', '/api/telas?buscar=sin-coincidencias')
      .expect(200)
      .expect([]);
    await consultar('get', '/api/telas?activa=N').expect(200).expect([]);
    await consultar('get', '/api/telas?activa=invalida').expect(400);
    await consultar('get', '/api/telas?buscar=x&buscar=y').expect(400);
    const literal = await consultar('post', '/api/telas')
      .send({
        nombre: 'API 100%_Literal',
        unidadMedida: 'M',
        uso: 'ambas',
        factorConversion: 0.25,
      })
      .expect(201);
    await consultar('get', '/api/telas?buscar=100%25_')
      .expect(200)
      .expect([literal.body]);
    await consultar('post', '/api/telas')
      .send({
        nombre: 'API Jersey',
        unidadMedida: 'KG',
        uso: 'principal',
        factorConversion: 4,
      })
      .expect(409);
    for (const body of [
      {},
      { nombre: '' },
      { nombre: 'x', unidadMedida: 'X' },
      { nombre: 'x', unidadMedida: 'M', idTela: 10 },
      { nombre: 'x', unidadMedida: 'M', anchoReferenciaCm: '12' },
      { nombre: 'x', unidadMedida: 'M', anchoReferenciaCm: 1.1234 },
      { nombre: 'x', unidadMedida: 'M', activa: true },
    ]) {
      await consultar('post', '/api/telas')
        .send({ uso: 'principal', factorConversion: 3, ...body })
        .expect(400);
    }
    await consultar('patch', ruta).send({}).expect(400);
    await consultar('patch', ruta).send({ nombre: 'Jersey' }).expect(409);
    const cambio = await consultar('patch', ruta)
      .send({
        unidadMedida: 'KG',
        factorConversion: 4,
        anchoReferenciaCm: 150.125,
      })
      .expect(200);
    assert.equal(cambio.body.anchoReferenciaCm, 150.125);
    assert.equal(cambio.body.nombre, tela.nombre);
    await consultar('get', '/api/telas/9007199254740992').expect(400);
    await consultar('get', '/api/telas/0').expect(400);
    await consultar('get', '/api/telas/99999').expect(404);
    await consultar('patch', '/api/telas/99999')
      .send({ activa: 'N' })
      .expect(404);
    await consultar('delete', '/api/telas/99999').expect(404);
    await consultar('delete', ruta).expect(204);
    await consultar('delete', ruta).expect(204);
    const baja = await consultar('get', ruta).expect(200);
    assert.equal(baja.body.activa, 'N');
    const alta = await consultar('patch', ruta)
      .send({ activa: 'Y', anchoReferenciaCm: null })
      .expect(200);
    assert.equal(alta.body.activa, 'Y');
    assert.equal(alta.body.anchoReferenciaCm, null);
    await require('./telas-permisos-api.cjs')(app, consultar, tela.idTela);
    await require('./colores-api.cjs')(http, consultar, tela.idTela);
    console.log(
      'OK: API de telas, sesión, origen, validaciones, duplicados, baja y reactivación.',
    );
  } finally {
    await app.close();
  }
};
