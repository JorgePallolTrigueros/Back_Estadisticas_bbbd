'use strict';

const { recursos } = require('../service/DefaultService');
const estadisticas = require('./estadisticas');

const id = { type: 'integer', minimum: 1 };
const texto = (maxLength = 255) => ({ type: 'string', maxLength, nullable: true });
const ficha = {
  type: 'object',
  properties: {
    id: { ...id, readOnly: true },
    nombre: { type: 'string', minLength: 1, maxLength: 255 },
    autor: texto(), generos: texto(), paises: texto(), plataformas: texto(),
    imagen: { ...texto(2048), description: 'URL HTTPS o ruta de assets/' },
    descripcion: texto(10000),
    anio: { type: 'integer', minimum: 1, maximum: 9999, nullable: true },
    duraciones: { type: 'integer', minimum: 0, maximum: 100000, nullable: true, description: 'Minutos' },
    puntos: { type: 'number', minimum: 0, maximum: 10, nullable: true }
  }
};
const obra = { $ref: '#/components/schemas/Obra' };
const contenido = schema => ({ 'application/json': { schema } });
const protegido = [{ bearerAuth: [] }];
const ok = schema => ({ 200: { description: 'Consulta realizada', content: contenido(schema) } });
const escritura = {
  400: { description: 'Datos no válidos' },
  401: { description: 'Se necesita una clave de edición' },
  404: { description: 'Obra no encontrada' },
  409: { description: 'Registro duplicado' }
};
const borrar = { security: protegido, responses: { 204: { description: 'Eliminación completada' }, ...escritura } };
const paths = {
  '/acceso': {
    get: {
      tags: ['Acceso'], summary: 'Comprobar el modo y los permisos de edición', security: [...protegido, {}],
      responses: ok({ type: 'object', properties: { demo: { type: 'boolean' }, editor: { type: 'boolean' } } })
    }
  }
};

for (const [clave, recurso] of Object.entries(recursos)) {
  const tags = [clave];
  paths['/' + clave] = {
    get: {
      tags, summary: 'Listar obras y campos editables',
      description: 'Campos en MySQL: ' + Object.keys(recurso.campos).join(', ') + '. Sin paginación devuelve todo el catálogo.',
      parameters: ['page', 'limit', 'id'].map(name => ({
        in: 'query', name, schema: name === 'limit' ? { ...id, maximum: 500 } : id
      })),
      responses: ok({ type: 'object', properties: {
        [clave]: { type: 'array', items: obra }, campos: { type: 'array', items: { type: 'string' } }
      } })
    },
    post: {
      tags, summary: 'Crear una obra', security: protegido,
      requestBody: { required: true, content: contenido({ ...ficha, required: ['nombre'], example: { nombre: 'Nueva obra' } }) },
      responses: { 201: { description: 'Obra creada', content: contenido(obra) }, ...escritura }
    },
    delete: {
      tags, summary: 'Eliminar obras por sus identificadores', ...borrar,
      parameters: [{ in: 'query', name: 'ids', required: true, schema: { type: 'string', example: '[1,2]' } }]
    }
  };
  paths['/' + clave + '/{id}'] = {
    parameters: [{ name: 'id', in: 'path', required: true, schema: id }],
    get: { tags, summary: 'Consultar una obra', responses: { ...ok(obra), 404: escritura[404] } },
    put: {
      tags, summary: 'Actualizar los campos enviados', security: protegido,
      requestBody: { required: true, content: contenido({ ...ficha, example: { nombre: 'Título revisado' } }) },
      responses: { ...ok(obra), ...escritura }
    },
    delete: { tags, summary: 'Eliminar una obra', ...borrar }
  };
}
for (const ruta of Object.keys(estadisticas)) {
  paths['/' + ruta] = { get: {
    tags: ['Estadísticas'], summary: ruta, responses: ok(ruta === 'nbPelisPorPaisesPorAnio'
      ? { type: 'array', items: { type: 'object' } } : { type: 'object' })
  } };
}

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Catálogo de entretenimiento', version: '1.1.0',
    description: 'La demo permite editar datos ficticios en memoria. En MySQL, las escrituras exigen la clave de edición. Consulta campos en cada lista antes de guardar.'
  },
  servers: [{ url: '/v1' }], paths,
  components: { schemas: { Obra: ficha }, securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } }
};
