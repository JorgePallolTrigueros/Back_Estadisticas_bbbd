'use strict';

const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const crearDemo = require('./demo');
const { recursos, catalogo } = require('../service/DefaultService');

async function exportar() {
  const db = crearDemo();
  const datos = {};
  try {
    for (const [clave, recurso] of Object.entries(recursos)) {
      const servicio = catalogo(db, recurso, true);
      datos[clave] = { [clave]: await servicio.listar(), campos: servicio.campos };
    }
    const archivo = join(__dirname, '../catalogo-demo.js');
    writeFileSync(archivo, 'globalThis.CATALOGO_DEMO = ' + JSON.stringify(datos) + ';\n');
    console.log('Catálogo ficticio exportado a catalogo-demo.js');
  } finally {
    db.close();
  }
}

exportar().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
