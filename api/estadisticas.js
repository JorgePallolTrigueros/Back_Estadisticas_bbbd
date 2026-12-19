'use strict';

// Conserva el contrato de las gráficas antiguas con los nombres del catálogo normalizado.
function contar(claves) {
  const contador = new Map();
  for (const clave of claves) contador.set(clave, (contador.get(clave) || 0) + 1);
  return [...contador].sort((a, b) => b[1] - a[1]);
}

function separar(texto) {
  return String(texto || '').split(',').map(s => s.trim()).filter(Boolean);
}

function primeros(campo, limite) {
  return filas => Object.fromEntries(contar(filas.flatMap(f => separar(f[campo]))).slice(0, limite));
}

function palabras(filas) {
  const tokens = filas.flatMap(f => String(f.descripcion || f.generos || '').toLowerCase().match(/\p{L}{4,}/gu) || []);
  const uniqueWords = [];
  const repeatedWordsCount = [];
  for (const [word, count] of contar(tokens)) {
    if (count === 1) uniqueWords.push(word);
    else repeatedWordsCount.push({ word, count });
  }
  return { uniqueWords, repeatedWordsCount };
}

function porPais(filas) {
  return contar(filas.flatMap(f => separar(f.paises))).map(([pais, total]) => ({ pais, total }));
}

function peliculasAcumuladas(filas) {
  const porAnio = new Map();
  const totales = new Map();
  for (const fila of filas) {
    const anio = Number(fila.anio);
    if (!Number.isInteger(anio) || anio < 1 || anio > 9999) continue;
    if (!porAnio.has(anio)) porAnio.set(anio, []);
    for (const pais of separar(fila.paises)) {
      if (pais === 'date') continue;
      porAnio.get(anio).push(pais);
      totales.set(pais, 0);
    }
  }
  return [...porAnio.keys()].sort((a, b) => a - b).map(date => {
    for (const pais of porAnio.get(date)) totales.set(pais, totales.get(pais) + 1);
    return { date, ...Object.fromEntries(totales) };
  });
}

function puntosPorAutor(filas) {
  const totales = new Map();
  for (const fila of filas) {
    if (!fila.autor) continue;
    totales.set(fila.autor, (totales.get(fila.autor) || 0) + (Number(fila.puntos) || 0));
  }
  return { autoresManga: [...totales].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([autor, value]) => ({ autor, value })) };
}

module.exports = {
  nbPelisPorPaises: ['pelis', ['paises'], filas => ({ nbPelis: porPais(filas) })],
  nbPelisPorPaisesPorAnio: ['pelis', ['paises', 'anio'], peliculasAcumuladas],
  nbComicsPorAutor: ['comics', ['autor'], primeros('autor', 10)],
  nbLibrosPorAutor: ['libros', ['autor'], primeros('autor', 15)],
  nbJuegosPorGenero: ['juegos', ['generos'], primeros('generos', 15)],
  puntosTotalesPorAutorManga: ['mangas', ['autor', 'puntos'], puntosPorAutor],
  nbAnimesPorPaises: ['animes', ['paises'], filas => ({ nbAnimes: porPais(filas) })],
  nbAnimesPorAnio: ['animes', ['anio'], filas => ({
    nbAnimes: contar(filas.map(f => Number(f.anio)).filter(a => Number.isInteger(a) && a > 0))
      .sort((a, b) => a[0] - b[0]).map(([year, count]) => ({ year, count }))
  })],
  nbDuracionAnioAnime: ['animes', ['anio', 'duraciones'], filas => ({
    duraciones: filas.map(f => ({ anio: Number(f.anio), duraciones: parseFloat(f.duraciones) }))
      .filter(f => f.anio > 0 && Number.isFinite(f.duraciones))
  })],
  nbGenerosAnime: ['animes', ['generos'], palabras],
  nbDescripcionesComic: ['comics', ['descripcion'], palabras],
  nbDescripcionesManga: ['mangas', ['descripcion'], palabras],
  nbDescripcionesSerie: ['series', ['descripcion'], palabras],
  nbDescripcionesEmulador: ['emuladores', ['descripcion'], palabras],
  nbDescripcionesLibro: ['libros', ['descripcion'], palabras],
  nbDescripcionesJuego: ['juegos', ['descripcion'], palabras]
};
