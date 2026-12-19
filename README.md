# Catálogo de entretenimiento

API local para consultar y editar películas, series, libros, cómics, manga, anime y videojuegos. Incluye estadísticas y una demo con obras y créditos ficticios. La interfaz se encuentra en [Front_estadisticas_bbdd](https://github.com/JorgePallolTrigueros/Front_estadisticas_bbdd).

## Probar la demo

Instala Node.js 22.13 o posterior. Desde la raíz de este repositorio ejecuta

```sh
npm ci --ignore-scripts
npm run demo
```

Abre la [documentación interactiva](http://127.0.0.1:8081/docs/) o consulta las [películas](http://127.0.0.1:8081/v1/pelis). La demo arranca SQLite en memoria con colecciones de entre 2 y 12 obras. Permite editar sin clave y recupera los datos de ejemplo al reiniciar. Puedes detener el servidor con `Ctrl+C`.

### Abrir la interfaz

Coloca los dos repositorios en la misma carpeta. Para probar los cambios antes de su integración, selecciona la rama `fix/estadisticas` en ambos proyectos. Instala y compila el proyecto Angular desde `Front_estadisticas_bbdd` antes de iniciar la API.

```sh
npm ci --ignore-scripts
npm run build
```

La API sirve el contenido de `../Front_estadisticas_bbdd/dist/barras-frontend/browser` en la [página principal](http://127.0.0.1:8081/). Si no encuentra la compilación, abre la documentación. También admite el servidor de desarrollo de Angular en los puertos 4200 y 4201.

Para una copia estática, ejecuta `npm run exportar` desde el backend. Copia el archivo generado `catalogo-demo.js` junto al `index.html` compilado, cambia `<base href="/">` por `<base href="./">` si publicas en una subcarpeta e incluye `<script src="catalogo-demo.js" defer></script>` antes de los scripts de Angular. Esta copia de solo lectura se genera siempre desde los datos ficticios iniciales.

## Usar MySQL

1. Prepara una base de datos con el esquema de [Extras_Estadisticas](https://github.com/JorgePallolTrigueros/Extras_Estadisticas). Revisa las sentencias de los volcados antes de importarlos en una base con datos. Usa [database/vose.sql](database/vose.sql) si quieres crear las dos tablas VOSE opcionales.
2. Copia `.env.example` a `.env` y configura la conexión. Usa una cuenta dedicada con permisos de lectura sobre las tablas necesarias. Si vas a editar, añade los permisos de inserción, actualización y borrado. Renueva las credenciales que se hayan publicado en versiones anteriores.
3. Ejecuta `npm start`. El servidor escucha en la interfaz local `127.0.0.1`. Las fichas y las estadísticas se pueden leer desde el equipo. Las escrituras quedan desactivadas si falta `ADMIN_TOKEN` o contiene menos de 32 caracteres.
4. Para editar, configura una clave aleatoria de al menos 32 caracteres en `.env`, reinicia el proceso e introduce la clave en la interfaz o en el botón **Authorize** de la documentación. Las peticiones de edición llevan `Authorization: Bearer <clave>`. Mantén la clave fuera del repositorio y de la compilación de Angular.

El esquema original no tiene las mismas columnas en todas las colecciones. El campo `campos` del listado indica cuáles admite cada una. Si falta una de las tablas VOSE, el listado de ese catálogo devuelve las obras y los campos vacíos.

| Recurso en `/v1` | Tabla de MySQL |
| --- | --- |
| `pelis`, `pelis2` | `pelis`, `pelis2`, respectivamente |
| `series` | `serie` |
| `libros`, `comics` | `libro`, `comic` |
| `animes`, `mangas` | `anime`, `manga` |
| `juegos`, `emuladores` | `juegos`, `emulador` |
| `anime_vose`, `manga_vose` | `anime_vose`, `manga_vose` |

## Consultas y pruebas

- `GET /v1/acceso` comprueba si la API usa la demo y si la petición puede editar.
- `GET /v1/pelis?page=1&limit=12` solicita la primera página. Sin parámetros, el listado devuelve todas las fichas. El límite por página es 500.
- `POST /v1/pelis` crea una obra. El nombre es obligatorio. `GET`, `PUT` y `DELETE` en `/v1/pelis/1` consultan, modifican o eliminan esa ficha. La actualización conserva los campos omitidos.
- `GET /v1/nbPelisPorPaises` devuelve el reparto por país. Las demás consultas estadísticas están en [Swagger UI](http://127.0.0.1:8081/docs/).

Ejecuta `npm test` para comprobar los contratos HTTP, el aislamiento de las tablas, las estadísticas y el control de edición. Las pruebas usan bases temporales en memoria y servidores locales que se cierran al terminar.
