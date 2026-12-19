'use strict';

// Solo estas tablas y columnas de Extras_Estadisticas son accesibles desde la API.
const comunes = ['nombre', 'autor', 'imagen', 'descripcion', 'generos', 'anio', 'paises', 'duraciones', 'puntos'];
const propias = (...nombres) => Object.fromEntries(nombres.map(k => [k, k]));
const cine = {
  nombre: 'titulo', autor: 'direcciones', imagen: 'fotografias', descripcion: 'sinopsises',
  ...propias('generos', 'anio', 'paises', 'duraciones')
};
const comic = propias('nombre', 'autor', 'imagen', 'descripcion');
const manga = { ...comic, puntos: 'puntos' };
const juego = { nombre: 'titulo', ...propias('imagen', 'descripcion', 'generos', 'plataformas') };

const recursos = {
  pelis: { tabla: 'pelis', campos: cine },
  pelis2: { tabla: 'pelis2', campos: cine },
  series: { tabla: 'serie', campos: { ...propias('nombre', 'descripcion', 'anio'), paises: 'origen' } },
  animes: { tabla: 'anime', campos: cine },
  anime_vose: { tabla: 'anime_vose', campos: cine, opcional: true },
  mangas: { tabla: 'manga', campos: manga },
  manga_vose: { tabla: 'manga_vose', campos: manga, opcional: true },
  comics: { tabla: 'comic', campos: comic },
  libros: { tabla: 'libro', campos: { nombre: 'titulo', autor: 'autor', imagen: 'imagen', descripcion: 'sinopsis' } },
  juegos: { tabla: 'juegos', campos: juego },
  emuladores: { tabla: 'emulador', campos: juego }
};

const largos = { nombre: 255, autor: 255, imagen: 2048, descripcion: 10000, generos: 255, paises: 255, plataformas: 255 };
const alias = new Map(Object.entries({
  titulo: 'nombre', direcciones: 'autor', director: 'autor', fotografias: 'imagen',
  sinopsises: 'descripcion', sinopsis: 'descripcion', origen: 'paises'
}));

function error(status, mensaje) {
  throw Object.assign(new Error(mensaje), { status });
}

function positivo(valor) {
  if (typeof valor === 'string' && /^\d+$/.test(valor)) valor = Number(valor);
  if (!Number.isSafeInteger(valor) || valor < 1) error(400, 'Se esperaba un entero positivo');
  return valor;
}

function imagenValida(valor) {
  if (/^\/?assets\/[\w./-]+$/.test(valor)) return !valor.includes('..');
  if (!URL.canParse(valor)) return false;
  const url = new URL(valor);
  return url.protocol === 'https:' && !url.username && !url.password;
}

function valorCampo(campo, valor) {
  if (typeof valor === 'string') valor = valor.trim();
  if (valor === null || valor === '') {
    if (campo === 'nombre') error(400, 'El nombre es obligatorio');
    return null;
  }
  if (Object.hasOwn(largos, campo)) {
    if (typeof valor !== 'string' || valor.length > largos[campo]) error(400, 'Texto no válido para ' + campo);
    if (campo === 'imagen' && !imagenValida(valor)) error(400, 'Usa una imagen HTTPS o de assets/');
    return valor;
  }
  if (campo === 'anio' && Number.isInteger(valor) && valor >= 1 && valor <= 9999) return valor;
  if (campo === 'duraciones' && Number.isInteger(valor) && valor >= 0 && valor <= 100000) return valor;
  if (campo === 'puntos' && Number.isFinite(valor) && valor >= 0 && valor <= 10) return valor;
  error(400, 'Valor no válido para ' + campo);
}

function leer(body, campos, id, tabla, demo) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) error(400, 'Se esperaba un objeto JSON');
  const datos = new Map();
  for (const [clave, valor] of Object.entries(body)) {
    if (clave === 'id' && id && positivo(valor) === id) continue;
    const campo = alias.get(clave) || clave;
    if (!Object.hasOwn(campos, campo)) {
      if (comunes.includes(campo) && (valor === null || valor === '')) continue;
      error(400, 'Campo no admitido para este catálogo');
    }
    const columna = campos[campo];
    if (datos.has(columna)) error(400, 'Campo repetido');
    const dato = valorCampo(campo, valor);
    if (!demo && tabla === 'serie' && ['nombre', 'paises'].includes(campo) && dato?.length > 45) {
      error(400, 'El nombre y el origen de una serie admiten 45 caracteres');
    }
    if (!demo && tabla.startsWith('manga') && campo === 'puntos' && dato !== null && !Number.isInteger(dato)) {
      error(400, 'Los puntos de manga en MySQL deben ser enteros');
    }
    datos.set(columna, dato);
  }
  if (!id && !datos.has(campos.nombre)) error(400, 'El nombre es obligatorio');
  if (!datos.size) error(400, 'No hay campos para guardar');
  return datos;
}

function normalizar(fila) {
  // El esquema original guarda años y duraciones como texto en algunos catálogos.
  for (const campo of ['anio', 'duraciones', 'puntos']) {
    const valor = parseFloat(fila[campo]);
    fila[campo] = Number.isFinite(valor) ? valor : null;
  }
  if (!fila.imagen || !imagenValida(fila.imagen)) fila.imagen = '';
  return fila;
}

function columnas(recurso, demo) {
  return demo ? { ...propias(...comunes), ...recurso.campos } : recurso.campos;
}

function catalogo(db, recurso, demo) {
  const { tabla } = recurso;
  const campos = columnas(recurso, demo);
  const proyeccion = [...new Set([...comunes, ...Object.keys(campos)])]
    .map(campo => (campos[campo] || 'NULL') + ' AS ' + campo).join(', ');
  const select = `SELECT id, ${proyeccion} FROM ${tabla}`;

  async function obtener(id) {
    const [fila] = await db.query(select + ' WHERE id = ?', [id]);
    if (!fila) error(404, 'La obra no existe');
    return normalizar(fila);
  }

  return {
    campos: Object.keys(campos),
    obtener,
    async listar({ page, limit, id } = {}) {
      let sql = select;
      const params = [];
      if (id !== undefined) {
        sql += ' WHERE id = ?';
        params.push(positivo(id));
      }
      sql += ' ORDER BY id';
      if (page !== undefined || limit !== undefined) {
        const cantidad = positivo(limit ?? 25);
        const inicio = (positivo(page ?? 1) - 1) * cantidad;
        if (cantidad > 500 || !Number.isSafeInteger(inicio)) error(400, 'Paginación no válida');
        sql += ' LIMIT ? OFFSET ?';
        params.push(cantidad, inicio);
      }
      const filas = await db.query(sql, params);
      return filas.map(normalizar);
    },
    async guardar(body, id) {
      const datos = leer(body, campos, id, tabla, demo);
      const nombres = [...datos.keys()];
      const valores = [...datos.values()];
      if (id) {
        const cambios = nombres.map(col => col + ' = ?').join(', ');
        await db.query(`UPDATE ${tabla} SET ${cambios} WHERE id = ?`, [...valores, id]);
      } else {
        const marcas = nombres.map(() => '?').join(', ');
        const resultado = await db.query(`INSERT INTO ${tabla} (${nombres.join(', ')}) VALUES (${marcas})`, valores);
        id = resultado.insertId;
      }
      return obtener(id);
    },
    async eliminar(ids) {
      if (!Array.isArray(ids) || !ids.length || ids.length > 100) error(400, 'Indica entre 1 y 100 identificadores');
      const marcas = ids.map(() => '?').join(', ');
      const resultado = await db.query(`DELETE FROM ${tabla} WHERE id IN (${marcas})`, ids.map(positivo));
      if (!resultado.affectedRows) error(404, 'La obra no existe');
    }
  };
}

module.exports = { recursos, columnas, catalogo, error, positivo };
