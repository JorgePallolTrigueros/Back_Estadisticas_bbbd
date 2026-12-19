'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const crearApp = require('../index');
const crearDemo = require('../database/demo');
const { recursos } = require('../service/DefaultService');
const estadisticas = require('../api/estadisticas');
const spec = require('../api/openapi');

const token = 'x'.repeat(48);
const autorizado = { Authorization: 'Bearer ' + token };

async function iniciar(t, opciones = {}) {
  const db = crearDemo();
  const servidor = crearApp({ db, demo: true, ...opciones }).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => servidor.close(resolve));
    db.close();
  });
  await once(servidor, 'listening');
  const origen = 'http://127.0.0.1:' + servidor.address().port;

  async function pedir(method, ruta, estado, datos, headers = {}) {
    const res = await fetch(origen + '/v1' + ruta, {
      method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(datos)
    });
    const texto = await res.text();
    assert.equal(res.status, estado, method + ' ' + ruta);
    if (texto) return JSON.parse(texto);
  }
  return { db, origen, pedir, get: ruta => pedir('GET', ruta, 200) };
}

test('La demo permite crear, actualizar, consultar y borrar en cada colección', async t => {
  const { get, pedir } = await iniciar(t);
  assert.deepEqual(await get('/acceso'), { demo: true, editor: true });
  for (const clave of Object.keys(recursos)) {
    const ruta = '/' + clave;
    const lista = await get(ruta);
    assert.ok(lista.campos.includes('nombre'));
    assert.ok(lista[clave].length > 0);
    if (clave === 'pelis') assert.equal(lista[clave].length, 12);
    const obra = await pedir('POST', ruta, 201, { nombre: "El libro de D'Artal", anio: 2020 });
    const detalle = ruta + '/' + obra.id;
    assert.equal(obra.nombre, "El libro de D'Artal");
    const cambiada = await pedir('PUT', detalle, 200, { nombre: 'Otro título' });
    assert.equal(cambiada.anio, 2020);
    assert.deepEqual(await get(detalle), cambiada);
    await pedir('DELETE', detalle, 204);
    await pedir('GET', detalle, 404);
    await pedir('DELETE', detalle, 404);
  }
});

test('Películas, pelis2, series y emuladores actualizan exclusivamente su tabla', async t => {
  const { db, pedir } = await iniciar(t, { demo: false, token });
  const put = (ruta, datos) => pedir('PUT', ruta + '/1', 200, datos, autorizado);
  const emulador = db.query('SELECT * FROM emulador WHERE id = 1');
  const pelis = db.query('SELECT * FROM pelis WHERE id = 1');
  await put('/pelis2', { titulo: 'Nueva película', autor: 'P. Alba', descripcion: 'Resumen' });
  assert.equal(db.query('SELECT titulo FROM pelis2 WHERE id = 1')[0].titulo, 'Nueva película');
  assert.deepEqual(db.query('SELECT * FROM emulador WHERE id = 1'), emulador);
  assert.deepEqual(db.query('SELECT * FROM pelis WHERE id = 1'), pelis);
  await put('/series', { nombre: 'Serie distinta', paises: 'España' });
  assert.equal(db.query('SELECT nombre FROM serie WHERE id = 1')[0].nombre, 'Serie distinta');
  assert.equal(db.query('SELECT titulo FROM pelis2 WHERE id = 1')[0].titulo, 'Nueva película');
  await put('/pelis', { nombre: 'Nueva cinta', autor: 'Otra directora' });
  assert.equal(db.query('SELECT direcciones FROM pelis WHERE id = 1')[0].direcciones, 'Otra directora');
  await put('/emuladores', { nombre: 'Nuevo juego' });
  assert.equal(db.query('SELECT titulo FROM emulador WHERE id = 1')[0].titulo, 'Nuevo juego');
});

test('Las escrituras fuera de la demo requieren clave y solo se exponen campos de catálogo', async t => {
  const { db, pedir, get } = await iniciar(t, { demo: false, token });
  db.query('ALTER TABLE pelis ADD COLUMN nota_privada TEXT');
  assert.equal((await get('/acceso')).editor, false);
  assert.equal((await pedir('GET', '/acceso', 200, undefined, autorizado)).editor, true);
  assert.ok(!('nota_privada' in await get('/pelis/1')));
  await pedir('POST', '/comics', 401, { nombre: 'Inédito' });
  await pedir('PUT', '/comics/1', 401, { nombre: 'Otro' }, { Authorization: 'Bearer incorrecta' });
  await pedir('DELETE', '/comics?ids=[1]', 401);
  await pedir('GET', '/pelis', 403, undefined, { Origin: 'https://otro.example' });
  await pedir('PUT', '/pelis/1', 400, { nota_privada: 'x' }, autorizado);
  await pedir('POST', '/comics', 201, { nombre: 'Inédito' }, autorizado);
});

test('Los tipos y límites se comprueban antes de modificar registros', async t => {
  const { pedir, get } = await iniciar(t);
  const antes = await get('/libros/1');
  for (const datos of [null, [], {}, { nombre: ' ' }, { nombre: {} }, { puntos: 11 },
    { anio: -2 }, { duraciones: 1.5 }, { imagen: 'file:///local' }, { id: 2, nombre: 'Inválido' }]) {
    await pedir('PUT', '/libros/1', 400, datos);
  }
  for (const ids of ['[]', '1', '["x"]', '[1,0]', '[1,{}]', 'invalido']) {
    await pedir('DELETE', '/libros?ids=' + encodeURIComponent(ids), 400);
  }
  assert.deepEqual(await get('/libros/1'), antes);
  await pedir('GET', '/libros/0', 400);
  await pedir('GET', '/libros?limit=9999', 400);
  await pedir('PUT', '/libros/999', 404, { nombre: 'Ausente' });
  await pedir('POST', '/libros', 413, { nombre: 'A'.repeat(150000) });
  await pedir('DELETE', '/libros?ids=[1,2]', 204);
  assert.equal((await get('/libros')).libros.length, 9);
});

test('El listado respeta página, límite e identificador', async t => {
  const { get } = await iniciar(t);
  const pagina = await get('/pelis?page=2&limit=3');
  assert.deepEqual(pagina.pelis.map(fila => fila.id), [4, 5, 6]);
  assert.deepEqual((await get('/pelis?id=4')).pelis, [pagina.pelis[0]]);
  assert.ok((await get('/Anime_vose')).animes.length > 0);
});

test('Las estadísticas usan el campo y la colección correctos', async t => {
  const { get, pedir } = await iniciar(t);
  for (const ruta of Object.keys(estadisticas)) assert.ok(await get('/' + ruta));
  await pedir('PUT', '/libros/1', 200, { autor: 'Autora de prueba', descripcion: 'Sinopsis distinta' });
  assert.equal((await get('/nbLibrosPorAutor'))['Autora de prueba'], 1);
  await pedir('PUT', '/mangas/1', 200, { descripcion: 'brújulas brújulas' });
  const palabras = (await get('/nbDescripcionesManga')).repeatedWordsCount;
  assert.ok(palabras.some(f => f.word === 'brújulas' && f.count === 2));
  assert.equal((await get('/nbPelisPorPaises')).nbPelis.reduce((n, fila) => n + fila.total, 0), 12);
});

test('Las respuestas de error no incluyen información interna de la base de datos', async t => {
  const { db, pedir } = await iniciar(t);
  db.query = () => { throw new Error('Detalle interno del catálogo'); };
  assert.deepEqual(await pedir('GET', '/pelis', 500), { error: 'No se pudo completar la operación' });
});

test('La documentación se sirve en local y enlaza las operaciones del catálogo', async t => {
  const { origen } = await iniciar(t);
  const docs = await fetch(origen + '/docs/');
  assert.match(await docs.text(), /swagger-ui/);
  assert.equal(spec.servers[0].url, '/v1');
  for (const clave of Object.keys(recursos)) {
    assert.ok(spec.paths['/' + clave].post.security);
    assert.ok(spec.paths['/' + clave + '/{id}'].put.security);
  }
});
