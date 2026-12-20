# Semana de entreno (PWA)

App personal de entrenamiento: qué sesión toca cada día según la semana (partido y futsal), cómo se hace cada ejercicio y, en las siguientes fases, registro de series, reglas de dolor y progresión, y evolución. Funciona sin conexión y se instala en la pantalla de inicio.

El encargo completo está en [`docs/CONTRATO.md`](docs/CONTRATO.md). El contenido del plan sale de [`public/programa.json`](public/programa.json) (fuente de verdad) y los dibujos de [`src/lib/figuras.js`](src/lib/figuras.js).

## Arrancar en local

Requiere Node 22.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # tests de lógica (Vitest)
npm run test:e2e     # recorrido en viewport de móvil (Playwright, construye y sirve en :4173)
```

## Construir

```bash
npm run build        # genera dist/ (estáticos + service worker + manifest)
npm run preview      # sirve dist/ en http://localhost:8080
```

`npm run icons` regenera los PNG del manifiesto a partir de `public/favicon.svg`.

## Desplegar con Docker

```bash
docker compose up -d --build   # http://localhost:8080
```

La imagen construye la app y la sirve con nginx (`nginx.conf`): `try_files` a `index.html` y `Cache-Control: no-cache` en `sw.js`, `index.html`, `programa.json` y el manifiesto, para que las versiones nuevas lleguen. Si Docker Hub limita las descargas, se pueden usar otras imágenes base:

```bash
docker build -t entreno \
  --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:22-alpine \
  --build-arg NGINX_IMAGE=public.ecr.aws/docker/library/nginx:1.27-alpine .
```

Para comprobar el contenedor con el recorrido de Playwright: `BASE_URL=http://localhost:8080 npm run test:e2e`.

El service worker solo funciona con HTTPS (o en `localhost`). Para usarla en el móvil, sírvela detrás de HTTPS.

**Azure Static Web Apps** u otro hosting estático: sube `dist/`. `public/staticwebapp.config.json` ya trae el fallback a `index.html` y las cabeceras de caché.

## Instalar en el móvil

- iPhone (Safari): Compartir → «Añadir a pantalla de inicio».
- Android (Chrome): menú → «Instalar aplicación».

Tras la primera visita abre sin red.

## Datos y copia de seguridad

Todo se guarda en el propio dispositivo (IndexedDB) y la app pide almacenamiento persistente para que el navegador no lo borre. La copia de seguridad (exportar e importar un JSON con todo) llega en la fase 5, en la pestaña Datos. Hasta entonces, borrar los datos del sitio en el navegador borra el registro.

## Estructura

```
public/programa.json      plan completo (fuente de verdad)
src/lib/figuras.js        dibujos SVG de los ejercicios
src/lib/programa.ts       tipos del plan, validación y escenario → sesión del día
src/lib/fecha.ts          fechas YYYY-MM-DD en hora de Madrid
src/lib/db.ts             esquema IndexedDB (Dexie), versionado
src/lib/plan.ts           primera carga de programa.json a IndexedDB
src/lib/semanas.ts        elección de semana con herencia de la anterior
src/app.tsx               interfaz (Preact)
tests/                    recorrido de Playwright
```
