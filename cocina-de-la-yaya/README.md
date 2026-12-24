# La cocina de la yaya

Juego de cocina para navegador. Abre `index.html` con doble clic: no hay nada que instalar ni compilar.

- **Cuatro recetas** (tortilla, gazpacho, paella y churros) y **14 minijuegos**.
- **Cocina interactiva**: lo que preparas en ella da puntos extra al plato.
- **Olla libre** con 12 recetas secretas.
- Ratón, dedo o teclado (espacio, flechas, tabulador; `M` espanta a Michi). Las notas se guardan en el navegador.

| Archivo | Qué contiene |
| --- | --- |
| `js/base.js` | Lienzo, partículas, sonido sintetizado y guardado |
| `js/dibujos.js` | Ingredientes, platos y personajes |
| `js/cocina.js` | Objetos de la cocina, olla y recetas secretas |
| `js/minijuegos.js` | Los 14 minijuegos |
| `js/juego.js` | Recetas, paneles y flujo de la partida |

Para añadir una receta: nueva entrada en `RECETAS` (`juego.js`) y su dibujo en `PLATOS` (`dibujos.js`).
