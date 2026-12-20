# Contrato: app de entrenamiento personal (PWA)

Este documento es el encargo para la sesión de Claude que va a construir la app. Léelo entero antes de escribir código. Si algo de aquí choca con lo que te pida Alejandro en la conversación, manda lo que diga él; si algo no está claro y es caro de deshacer, pregunta antes.

Archivos que acompañan a este contrato:

| Archivo | Qué es |
| --- | --- |
| `programa.json` | El plan completo: 113 ejercicios con pasos, clave técnica, dibujo y grupo muscular; 10 sesiones; la matriz de semanas según partido y futsal; reglas; objetivos de volumen; tests. Es la fuente de verdad del contenido: no inventes ejercicios ni cambies dosis. |
| `figuras.js` | Módulo ES sin dependencias que dibuja cada ejercicio como figura SVG (`D` y `frameSVG`). Reutilízalo tal cual. |
| `referencia-v1.html` | La versión actual, una sola página sin registro. Sirve para ver el comportamiento y el tono esperados. |

---

## 1. Qué es y para quién

Una app personal, de un solo usuario (Alejandro), para:

1. Saber qué entrenamiento toca cada día según cómo venga la semana (partido sí/no y qué día; entrenos de futsal martes, jueves, ambos o ninguno).
2. Ver cómo se hace cada ejercicio (dibujo de inicio y final, pasos, clave) y elegir alternativas.
3. **Registrar** cada sesión: series, repeticiones, kilos, RIR y dolor de rodilla.
4. Recibir las indicaciones de progresión y de dolor que marcan sus reglas.
5. Ver su evolución: cargas, volumen semanal por grupo muscular frente a objetivos, tests de simetría de la rodilla.

Se usa sobre todo **en el móvil, en el gimnasio**, a veces sin cobertura. Tiene que funcionar offline e instalarse en la pantalla de inicio (iOS y Android). También tiene que poder servirse desde un servidor propio como web app normal.

Idioma: español de España. Semana de lunes a domingo. Zona horaria Europe/Madrid. Unidades: kg, metros, segundos.

## 2. Contexto que condiciona el diseño

Alejandro es futbolista de sala aficionado con artrosis postraumática precoz en la rodilla derecha (plastia de LCA y meniscectomía interna antiguas). El dolor depende de la compresión: bajadas, flexión profunda con carga y giros con carga. También tiene una placa en el húmero distal (codo derecho) que molesta con frío y al soltar tensión de golpe. Estas reglas, ya incluidas en `programa.json`, son parte del producto:

- Carga de rodilla hasta 90° de flexión.
- Semáforo de dolor durante la sesión: 0-2/10 sigue; 3-4/10 baja la carga un 25 %; 5/10 o más, para ese ejercicio y pasa a una alternativa sin dolor.
- Regla de las 24 h: si a la mañana siguiente la rodilla está peor que su línea base, la siguiente sesión de pierna va con un 30 % menos (o fuera).
- Progresión: cuando todas las series de un ejercicio llegan a lo alto del rango de repeticiones con RIR 2 o más, se sube el peso en la siguiente sesión.
- Tras una semana o más sin entrenar, primera sesión al 80 % de las cargas.
- Primeras 2-3 semanas con el equipo: volumen de pierna a la mitad.

La app **no da consejo médico**: aplica las reglas que él ya tiene y las muestra como recordatorio. No añadas recomendaciones de salud propias.

## 3. Alcance

### Versión 1 (lo que hay que entregar)

**Hoy**
- Pantalla de inicio que abre en el día de hoy: qué sesión toca, duración y foco.
- Selector de la semana (partido: sábado, domingo o sin partido; futsal: martes y jueves, solo martes, solo jueves o ninguno). Se guarda **por semana**, no global: cada lunes hereda la elección de la semana anterior hasta que la cambie.
- Tira de 7 días con la sesión de cada uno y el día de hoy marcado. Tocar un día muestra su sesión.
- Notas del escenario (`escenarios.notas`).

**Sesión**
- Bloques e ítems de la sesión con su dosis y nota. Los bloques con `soloSiSinPartido: true` solo aparecen en semanas sin partido.
- Por ítem: botón «Cómo se hace» (dibujos con `figuras.js`, pasos y clave) y botón «Alternativas». Elegir una alternativa la deja guardada para ese ejercicio en adelante (por nombre de ejercicio original), con su dosis propia si la tiene, y muestra «En lugar de: …». Se puede volver al original.
- Registro por serie: kilos, repeticiones, RIR (0-5) y dolor de rodilla (0-10, opcional, por defecto el último valor del día). Para ejercicios por tiempo o distancia (`dosis` con ″ o m), campo de segundos o metros en lugar de repeticiones. Para ejercicios sin peso, kilos opcional.
- Valores precargados con lo registrado la última vez en ese ejercicio (o esa alternativa) y la indicación de progresión si toca.
- Temporizador de descanso que arranca al marcar una serie (90″ por defecto, editable; vibración si el dispositivo lo permite).
- Marcar ejercicio como hecho y progreso de la sesión («X de Y»).
- Nota libre por sesión.

**Reglas activas**
- Dolor 3-4 en una serie: aviso en línea «Baja un 25 %» con el peso propuesto ya calculado (redondeo a 1 kg, o a 2 kg si es barra).
- Dolor ≥ 5: aviso «Para y cambia a una alternativa» con acceso directo a las alternativas.
- Check matinal opcional (se ofrece al abrir la app antes de las 12:00 el día siguiente a una sesión con pierna): «¿La rodilla está mejor, igual o peor que tu línea base?». Si «peor», la próxima sesión de pierna muestra cargas propuestas al 70 % y un aviso.
- Si han pasado 7 días o más desde la última sesión registrada, cargas propuestas al 80 % y aviso.
- Progresión: si en la última sesión de ese ejercicio todas las series alcanzaron el tope del rango con RIR ≥ 2, propone +2,5 kg (mancuerna/polea: +1-2 kg, el escalón mínimo que haya; configurable por ejercicio).

**Progreso**
- Historial por ejercicio: lista de sesiones y gráfico de la mejor serie (e1RM con Epley, kg × (1 + reps/30)) y de la carga máxima.
- Volumen semanal: series efectivas por grupo muscular frente a `objetivosSeriesSemana` (barra con el rango objetivo marcado). Una serie cuenta para todos los grupos de `ejercicios[].grupos`. No cuentan los bloques cuyo título empieza por «Activación» o «Cierre». Pierna, glúteo e isquio no tienen objetivo: se muestran contra `referenciaSeriesSemana` (el rango según el escenario de esa semana), sin aviso por debajo y con aviso solo si se pasa del máximo.
- Dolor medio por semana (línea simple).
- Tests (`tests`): registrar prensa a una pierna (reps izquierda y derecha) y hop tests (distancias o tiempo por pierna); muestra el índice de simetría (pierna operada / sana × 100) con el umbral del 90 % y recuerda cuándo toca el siguiente.

**Datos**
- Todo en el dispositivo (IndexedDB). Pedir almacenamiento persistente (`navigator.storage.persist()`).
- Exportar e importar todo en un JSON (copia de seguridad). Importar avisa antes de sobrescribir.
- Editor sencillo del plan: cambiar dosis y notas de un ítem, reordenar, añadir o quitar ejercicios de una sesión eligiendo del catálogo. Botón «Restaurar plan original» desde `programa.json`.

### Versión 2 (no la hagas sin que te lo pida)
- Sincronización con un backend propio para usarla desde varios dispositivos.
- Sesiones de fútbol sala con RPE y minutos para calcular carga semanal (RPE × minutos).
- Recordatorios con notificaciones.

### Fuera de alcance
- Multiusuario, registro de cuentas, redes sociales, IA dentro de la app.

## 4. Decisiones técnicas por defecto

Alejandro trabaja con Python, Docker y Azure. Si prefiere otra cosa, lo dirá; si no, usa esto:

| Tema | Decisión |
| --- | --- |
| Frontend | Vite + TypeScript + React (o Preact si prefieres menos peso). Sin framework de UI pesado; CSS propio con variables, claro y oscuro. |
| PWA | `vite-plugin-pwa` con Workbox: precache de toda la app, `manifest.webmanifest` con iconos 192/512 y maskable, `display: standalone`, `start_url: /`. Debe abrir sin red tras la primera visita. |
| Datos | IndexedDB con Dexie. Esquema versionado con migraciones. |
| Gráficos | uPlot o SVG propio; nada que pese más de ~50 kB gzip. |
| Tests | Vitest para la lógica (escenarios, reglas, progresión, volumen) y Playwright para un recorrido en viewport de móvil. |
| Despliegue | `npm run build` genera estáticos. Incluye `Dockerfile` (nginx sirviendo `dist/`, con `try_files` a `index.html` y cabeceras correctas para el service worker: `Cache-Control: no-cache` en `sw.js` y `index.html`) y `docker-compose.yml`. Debe funcionar también en Azure Static Web Apps o cualquier hosting estático con HTTPS. |
| Rendimiento | Lighthouse PWA instalable; carga inicial < 200 kB gzip sin contar `programa.json`. |

## 5. Modelo de datos

Contenido (solo lectura, de `programa.json`; se copia a IndexedDB la primera vez y lo modifica el editor):

- `ejercicios`: `{ id, nombre, dibujo|null, pasos[3], clave, grupos[] }`
- `sesiones`: `{ id, titulo, corto, color, duracion, foco, bloques[] | info[] }`; cada bloque `{ titulo, nota, soloSiSinPartido?, items[] }`; cada ítem `{ ejercicio, dosis, nota, alternativas[{ ejercicio, dosis|null }] }`
- `escenarios.semana[partido][futsal]`: 7 elementos (lunes→domingo), cada uno una lista de ids de sesión (un día puede tener dos, p. ej. `["supB","pistaC"]`).

Registro (tablas nuevas; todas con `id`, `creadoEn`, `actualizadoEn` para poder sincronizar en la v2):

| Tabla | Campos |
| --- | --- |
| `semanas` | `lunes` (fecha ISO, clave), `partido`, `futsal` |
| `sesionesHechas` | `id`, `fecha`, `sesionId`, `inicio`, `fin`, `nota` |
| `series` | `id`, `sesionHechaId`, `itemRef` (sesión + bloque + índice), `ejercicioId` (el realmente hecho, original o alternativa), `orden`, `kg`, `reps`, `segundos`, `metros`, `rir`, `dolor`, `hecha` |
| `elecciones` | `ejercicioOriginalId` → `ejercicioElegidoId` |
| `checksRodilla` | `fecha`, `estado` (`mejor` / `igual` / `peor`) |
| `tests` | `id`, `fecha`, `tipo`, `izquierda`, `derecha`, `unidad`, `nota` |
| `ajustes` | descanso por defecto, escalones de peso, tema |

Las fechas se guardan como `YYYY-MM-DD` en hora local de Madrid. No uses `toISOString()` para obtener el día.

## 6. Lógica que debe tener tests

1. Escenario → sesión del día, para las 12 combinaciones y los 7 días (compara con `escenarios.semana`).
2. Bloque «Extra si no hay partido» visible solo con partido = `no`.
3. Semáforo: dolor 3 y 4 → −25 %; 5 → parar; 0-2 → nada.
4. Regla de 24 h y regla de 7 días → factor 0,7 y 0,8 sobre la carga propuesta (si coinciden, el menor).
5. Progresión: dado un rango «3 × 8-10» y series registradas, propone subir solo si todas llegan a 10 con RIR ≥ 2. Debe entender rangos `a-b`, fijos (`3 × 6`), «por lado/pierna», tiempos (`2 × 20″`) y distancias (`3 × 20 m`).
6. Volumen semanal por grupo, excluyendo activación y cierre.
7. Índice de simetría de los tests.
8. Exportar → importar devuelve exactamente los mismos datos.
9. Referencia de volumen: elegir el rango de `referenciaSeriesSemana` según el escenario (`sinFutsalNiPartido` solo con partido = `no` y futsal = `ninguno`; el resto, `conFutsalOPartido`) y avisar solo por encima del máximo.

## 7. Criterios de aceptación

- Instalada en un iPhone desde Safari y en Android desde Chrome, abre en modo avión y deja registrar una sesión completa.
- En un móvil de 375 px de ancho: sin scroll horizontal, objetivos táctiles de 44 px, campos numéricos con teclado numérico (`inputmode="decimal"`), registrar una serie cuesta como mucho dos toques más la escritura.
- Los dibujos se ven bien en claro y oscuro.
- Cerrar la app a mitad de sesión y volver no pierde nada.
- El contenido de `programa.json` aparece completo y sin cambios en la app nueva (ejercicios, dosis, notas, alternativas, pasos).
- Pasan los tests de la sección 6 y el recorrido de Playwright.
- `docker compose up` sirve la app en `http://localhost:8080` y el service worker se registra.
- README con: cómo arrancar en local, cómo construir, cómo desplegar con Docker y cómo hacer copia de seguridad.

## 8. Cómo trabajar

1. Empieza por un esqueleto que ya se instale como PWA y lea `programa.json`, y enséñalo.
2. Después: Hoy + Sesión con registro. Luego reglas. Luego Progreso y tests. Luego editor y export/import.
3. Al terminar cada fase, resume qué funciona y qué falta en pocas líneas.
4. No cambies el contenido del plan por tu cuenta. Si ves un error en `programa.json`, dilo.
5. Mantén el estilo visual de `referencia-v1.html` (azul pista `#1b3ea6`, naranja balón `#ff6a2b`, Barlow Condensed para títulos e Inter para texto), salvo que pida otro.
