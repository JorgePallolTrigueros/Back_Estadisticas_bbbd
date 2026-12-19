'use strict';

const { recursos, catalogo, positivo, error } = require('../service/DefaultService');
const estadisticas = require('../api/estadisticas');

function idsConsulta(valor) {
  if (typeof valor !== 'string') error(400, 'Falta la lista de identificadores');
  try {
    return JSON.parse(valor);
  } catch {
    error(400, 'Lista de identificadores no válida');
  }
}

module.exports = function registrar(router, db, demo) {
  // Conserva las antiguas claves de respuesta junto a los nombres de las colecciones.
  const alias = { emuladores: 'emuladors', anime_vose: 'animes', manga_vose: 'mangas', pelis2: 'pelis' };
  for (const [clave, recurso] of Object.entries(recursos)) {
    const servicio = catalogo(db, recurso, demo);
    const ruta = '/' + clave;
    const detalle = ruta + '/:id';

    router.get(ruta, async (req, res) => {
      let filas;
      try {
        filas = await servicio.listar(req.query);
      } catch (e) {
        if (!recurso.opcional || e.code !== 'ER_NO_SUCH_TABLE') throw e;
        return res.json({ [clave]: [], [alias[clave]]: [], campos: [] });
      }
      const datos = { [clave]: filas, campos: servicio.campos };
      if (alias[clave]) datos[alias[clave]] = filas;
      res.json(datos);
    });

    router.get(detalle, async (req, res) => {
      res.json(await servicio.obtener(positivo(req.params.id)));
    });

    router.post(ruta, async (req, res) => {
      const creado = await servicio.guardar(req.body);
      res.status(201).json(creado);
    });

    router.put(detalle, async (req, res) => {
      res.json(await servicio.guardar(req.body, positivo(req.params.id)));
    });

    router.delete(detalle, async (req, res) => {
      await servicio.eliminar([req.params.id]);
      res.status(204).end();
    });

    router.delete(ruta, async (req, res) => {
      await servicio.eliminar(idsConsulta(req.query.ids));
      res.status(204).end();
    });
  }

  for (const [ruta, [clave, campos, transformar]] of Object.entries(estadisticas)) {
    const { tabla, campos: columnas } = recursos[clave];
    const seleccion = campos.map(k => columnas[k] + ' AS ' + k).join(', ');
    router.get('/' + ruta, async (req, res) => {
      const filas = await db.query(`SELECT ${seleccion} FROM ${tabla}`);
      res.json(transformar(filas));
    });
  }
};
