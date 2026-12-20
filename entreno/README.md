# Semana de entreno (PWA)

App personal de entrenamiento: qué sesión toca cada día según la semana (partido y futsal), cómo se hace cada ejercicio, registro de cada serie (kg, repeticiones o segundos o metros, RIR y dolor de rodilla) con temporizador de descanso, avisos del semáforo de dolor y de las reglas de 24 h, 7 días y progresión, y una pestaña de progreso con recomendaciones, volumen por grupo, dolor medio, historial por ejercicio y tests de simetría. Funciona sin conexión y se instala en la pantalla de inicio.

## Cómo se usa

- **Hoy**: abre en el día de hoy. «Cambiar semana» elige partido y futsal de esta semana (cada lunes hereda la anterior). Toca un día para ver su sesión.
- **Registrar una serie**: los campos vienen precargados con lo de la última vez (y con la subida de peso o el 70-80 % ya aplicados si toca). Corrige lo que haga falta y toca el círculo de la serie: queda hecha y arranca el descanso. El círculo grande del ejercicio marca todas sus series.
- **Notas**: «Nota» en cada ejercicio (la verás junto al ejercicio la próxima vez) y, al final de cada sesión, notas de la sesión y «Para el próximo día», que aparece arriba el siguiente día de entreno.
- **Progreso**: recomendaciones (solo tus reglas aplicadas a tus datos), resumen de la semana, volumen por grupo frente a objetivos, series por semana, dolor medio, historial con e1RM y carga máxima, escalón de subida por ejercicio, y tests de rodilla.
- **Datos**: descanso por defecto y tema.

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

### Despliegue automático (GitHub Actions → Azure)

`.github/workflows/entreno.yml` (en la raíz del repositorio) hace dos cosas:

- En cada push o pull request que toca `entreno/`, comprueba los tipos y pasa los tests unitarios y los de Playwright.
- En `main`, si todo pasa, publica `dist/` en Azure Static Web Apps.

Para activarlo:

1. En Azure, crea un recurso **Static Web App** (plan Free) con origen «Other».
2. Copia su *deployment token* (Overview → Manage deployment token).
3. En GitHub: Settings → Secrets and variables → Actions → nuevo secreto `AZURE_STATIC_WEB_APPS_API_TOKEN` con ese token.
4. En GitHub: Settings → Environments → crea `produccion` (puedes exigir aprobación manual antes de cada despliegue).

Azure da HTTPS en `https://<nombre>.azurestaticapps.net`; se puede añadir un dominio propio.

## Instalar en el móvil

- iPhone (Safari): Compartir → «Añadir a pantalla de inicio».
- Android (Chrome): menú → «Instalar aplicación».

Tras la primera visita abre sin red.

## Actualizaciones

No hace falta reinstalar la app: se actualiza sola desde la URL donde está desplegada.

- **Cuándo busca versión nueva.** Al abrirla, al volver a ella (como mucho una vez por minuto) y cada hora si sigue abierta. Necesita conexión. Descarga la versión nueva en segundo plano.
- **Cómo se aplica.** Arriba aparece «Hay una versión nueva de la app» con **Actualizar** y **Luego**. Al pulsar Actualizar, guarda lo que estabas escribiendo y recarga. Si eliges Luego, se aplica sola la próxima vez que abras la app desde cero.
- **Qué no se toca.** Nunca recarga sola a mitad de una serie, y los datos (IndexedDB) no se borran.
- **Qué versión tienes.** Aparece en Datos › Registro: fecha y hora de compilación y commit.
- **Cambios en el plan.** Un cambio solo en `programa.json` llega al recargar la app. Si tu plan no está editado, se aplica solo. Si lo está, se mantiene y Datos avisa de que hay versión nueva.
- **Cuándo hay que reinstalar.** Solo si cambia la URL (otro dominio): los datos son de cada dominio, así que antes exporta una copia y luego impórtala en la nueva.

## Datos y copia de seguridad

Todo se guarda en el propio dispositivo (IndexedDB) y la app pide almacenamiento persistente para que el navegador no lo borre. Borrar los datos del sitio en el navegador borra el registro, así que conviene exportar copias:

- **Exportar copia** (pestaña Datos) descarga `entreno-AAAA-MM-DD.json` con todas las tablas, plan incluido. En el móvil abre la hoja de compartir para guardarlo en Archivos, Drive o el correo.
- **Importar copia…** valida el archivo y, antes de sustituir nada, muestra un aviso con la fecha de la copia y cuántas sesiones, series y tests trae. Sustituye todo lo del dispositivo en una sola transacción.

## Cambiar días y rutinas propias

- **Cambiar un día:** en Hoy, toca el día y «Cambiar este día». Puedes intercambiarlo con otro día de la semana (por ejemplo, pierna ↔ Superior A) o elegir a mano sus sesiones (hasta tres). Solo afecta a esa fecha; los días cambiados llevan ✎, y «Volver al plan» lo deshace.
- **Partido o futsal aplazado:** pon Partido o Futsal en su día nuevo y otra cosa en el original. La app se fija en si queda partido en la semana para el bloque «Extra si no hay partido» y para la referencia de volumen.
- **Cambiar la semana a mitad:** «Cambiar semana» no mueve los días ya entrenados: se quedan como estaban y el resto sigue el escenario nuevo.
- **Rutinas propias:** en Datos › Editar plan › «+ Nueva rutina», vacía o copiando otra sesión. Tiene nombre, nombre corto, color y la opción «es de pierna», que la hace contar para las reglas de rodilla. Se editan como el resto, pueden tener bloques nuevos y se usan con «Cambiar este día».
  - Crearlas no cuenta como editar el plan.
  - Se conservan al restaurar el plan original y cuando llega un `programa.json` nuevo.

## Editar el plan

En Datos › Editar plan se elige una sesión y, por ejercicio, se puede cambiar la dosis y la nota, subirlo o bajarlo, quitarlo o añadir otro del catálogo. Los cambios se guardan al momento y se ven en Hoy.

- Cada ítem tiene un `uid` estable, así que reordenar o quitar no mueve ni pierde lo ya registrado.
- Con el plan editado, un `programa.json` nuevo no lo pisa: la app avisa de que hay versión nueva.
- **Restaurar plan original** vuelve a `programa.json` sin tocar el registro.

## Estructura

```
public/programa.json      plan completo (fuente de verdad)
src/lib/figuras.js        dibujos SVG de los ejercicios
src/lib/programa.ts       tipos del plan, validación y escenario → sesión del día
src/lib/fecha.ts          fechas YYYY-MM-DD en hora de Madrid
src/lib/db.ts             esquema IndexedDB (Dexie), versionado
src/lib/plan.ts           primera carga de programa.json a IndexedDB
src/lib/dosis.ts          lectura de dosis («3 × 8-10», «2 × 20″ por lado»…)
src/lib/reglas.ts         semáforo, reglas de 24 h y 7 días, progresión, redondeos
src/lib/analisis.ts       volumen por grupo, dolor medio, e1RM, simetría
src/lib/recomendaciones.ts  recomendaciones a partir de las reglas
src/lib/registro.ts       escrituras (series, notas, elecciones, semana, ajustes)
src/lib/estado.ts         lectura viva del registro y derivados
src/lib/temporizador.ts   descanso (guarda la hora de fin; sobrevive a cerrar la app)
src/app.tsx, src/components/  interfaz (Preact)
tests/                    recorrido de Playwright
```
