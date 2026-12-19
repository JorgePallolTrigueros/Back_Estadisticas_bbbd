'use strict';

const { DatabaseSync } = require('node:sqlite');
const { recursos, columnas } = require('../service/DefaultService');

// Obras y créditos inventados para la demo. No se consultan bases externas.
const titulos = {
  pelis: ['Órbita de sal', 'La ciudad sumergida', 'El último faro', 'Un verano azul', 'Niebla en Kioto', 'La casa del bosque', 'Estación polar', 'Bajo dos lunas', 'El atlas perdido', 'Cielo de cobre', 'Jardín de cristal', 'El viaje de Vera'],
  pelis2: ['Marea gris', 'Mapa de ceniza', 'Piedras de luz', 'Puerto de abril', 'Oeste', 'El canal secreto', 'Los viajeros', 'Archipiélago azul', 'Brújula rota', 'Reloj de vapor', 'El cajón sellado', 'Aeropuerto de papel'],
  series: ['Turno de noche', 'Los recién llegados', 'Ecos de la bahía', 'El club de junio', 'Nueve inviernos', 'En terreno ajeno', 'Ruta norte'],
  animes: ['Pilotos de Némora', 'La montaña flotante', 'Distrito cero', 'Quince campanadas', 'El tren de otoño', 'La voz del bambú', 'Los náufragos', 'El coloso dormido', 'Alas de tinta'],
  anime_vose: ['La nave del alba', 'Rumbo a Iru', 'El monje de piedra'],
  mangas: ['Reactor de jade', 'Espada de bambú', 'La tinta invisible', 'Cartas de mayo', 'La luz del andén', 'Callejón siete'],
  manga_vose: ['Las islas mecánicas', 'Arqueros del sur', 'Humo rojo', 'Sesión continua'],
  comics: ['Horizonte cero', 'Navegantes del aire', 'La llave de cobre', 'Los días largos', 'Diario del río'],
  libros: ['La última antena', 'Sur sin fronteras', 'Siete sobres', 'Cuaderno de agosto', 'Una biblioteca vacía', 'Voces de la torre', 'La expedición blanca', 'Atlas de los planetas', 'Crónicas de arena', 'Un balcón al oeste', 'Pájaros de vidrio'],
  juegos: ['Órbita roja', 'La senda oculta', 'El caso del reloj', 'Cabaña junto al mar', 'La estación de Ada', 'Sombras de la mina', 'Exploradores del hielo', 'Frontera lunar'],
  emuladores: ['Cometa 16', 'Isla pirata']
};

const generos = ['Ciencia ficción', 'Aventura', 'Misterio', 'Drama', 'Drama', 'Suspense', 'Aventura', 'Ciencia ficción', 'Aventura', 'Drama', 'Fantasía', 'Comedia'];
const autores = ['Iria Lunaverde', 'Nil Sotoclaro', 'Vera Miraluz', 'Lía Monteazul', 'Teo Brisamar', 'Joana Cardeluz', 'Hugo Valdeoro'];
const paises = ['España', 'México', 'Argentina', 'Francia', 'Japón', 'Portugal'];
const historias = [
  'Una señal de origen desconocido cambia el rumbo de la expedición y obliga a la tripulación a tomar una decisión.',
  'Dos exploradoras siguen una ruta imposible hasta los restos de una ciudad que desapareció hace siglos.',
  'Una llave sin dueño y una fotografía antigua son las únicas pistas para resolver una desaparición.',
  'Un grupo de amigos regresa al lugar de su infancia para cumplir la promesa que hicieron durante el verano.',
  'Tras años en el extranjero, una violinista vuelve a su ciudad natal y descubre las cartas de su primera maestra.',
  'Una tormenta deja aislados a cinco viajeros. Al amanecer encuentran una sexta maleta en la entrada.',
  'Para rescatar a un compañero perdido, el equipo deberá atravesar el hielo antes de la primera noche polar.',
  'Tras perder el contacto con la Tierra, una colonia espacial intenta construir un nuevo hogar.',
  'Un mapa incompleto conduce a dos hermanos por una antigua ruta comercial en busca del diario de su abuelo.',
  'La última semana de trabajo de una artesana reúne a tres generaciones de su familia en el mismo taller.',
  'Una aprendiz descubre que las plantas de su jardín conservan los recuerdos de las personas que las cuidaron.',
  'La confusión de dos billetes convierte un viaje rutinario en una aventura llena de encuentros inesperados.'
];

module.exports = function crearDemo() {
  const sqlite = new DatabaseSync(':memory:');
  for (const [indice, [clave, recurso]] of Object.entries(recursos).entries()) {
    const campos = columnas(recurso, true);
    const tipos = { anio: 'INTEGER', duraciones: 'INTEGER', puntos: 'REAL' };
    const definicion = Object.entries(campos).map(([k, col]) => col + ' ' + (tipos[k] || 'TEXT'));
    sqlite.exec(`CREATE TABLE ${recurso.tabla} (id INTEGER PRIMARY KEY AUTOINCREMENT, ${definicion.join(', ')})`);
    const marcas = definicion.map(() => '?').join(', ');
    const insertar = sqlite.prepare(`INSERT INTO ${recurso.tabla} (${Object.values(campos).join(', ')}) VALUES (${marcas})`);
    titulos[clave].forEach((nombre, i) => {
      const datos = {
        nombre,
        autor: autores[(i + indice) % autores.length],
        imagen: clave === 'pelis' ? `assets/posters/${i + 1}.svg` : '',
        descripcion: historias[i],
        generos: generos[i],
        anio: 2018 + ((i * 3 + indice) % 8),
        paises: paises[(i + indice) % paises.length],
        duraciones: indice < 5 ? (indice < 2 ? 85 : 22) + (i * 7) % 35 : null,
        puntos: (62 + (i * 13 + indice * 3) % 37) / 10,
        plataformas: ['PC', 'Consola', 'Portátil'][i % 3]
      };
      insertar.run(...Object.keys(campos).map(k => datos[k]));
    });
  }

  return {
    query(sql, params = []) {
      const stmt = sqlite.prepare(sql);
      if (sql.startsWith('SELECT')) return stmt.all(...params);
      const resultado = stmt.run(...params);
      return { insertId: resultado.lastInsertRowid, affectedRows: resultado.changes };
    },
    close: () => sqlite.close()
  };
};
