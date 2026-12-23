# Inicio con sendero y panel — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El inicio muestra un sendero de campamento con los mundos y, al lado, un panel con mascota, misiones y botones, con un «Seguir» que lleva a donde toca.

**Architecture:** `src/trail.js` (puro) decide el estado de cada parada y el destino de «Seguir»; `renderHome` en `src/app.js` pinta mapa y panel; `src/styles.css` los coloca según orientación.

**Tech Stack:** HTML, CSS, SVG y JS puros; `node --test`; `build.sh`. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-22-inicio-sendero-design.md`
**Maqueta:** `docs/superpowers/mockups/2026-12-22-inicio.html` (opción A)

## Global Constraints

- Tras tocar `src/`: `bash build.sh` y se commitea `index.html`.
- No cambian los datos guardados, el desbloqueo, las misiones, las estrellas ni las monedas.
- Sin desplazar, con letra normal, a 1280×800 y 800×1280.
- Colores solo por tokens; iconos de `Icons`, sin emojis en controles (los emojis de los mundos, que son contenido, se quedan).
- Textos nuevos en `es` y `en`. Tocables de 64 px como mínimo. El sendero no se anima.
- Los demás cambios de pantalla (mundo, lectura, preguntas) quedan fuera.
- Repo público: perfiles de prueba `Ana` y `Leo`.
- Los commits terminan con la línea `Co-Authored-By` del modelo que implemente.

## Review Focus

1. La tableta deja menos alto que la maqueta (barras del navegador: 1280×700, 800×1180): se puede desplazar, pero nada se corta ni se solapa (Task 3).
2. Pantalla de teléfono (390 px de ancho): sin solapes ni desplazamiento horizontal (Task 3).
3. Letra grande y para dislexia con nombre de 20 caracteres: ni el panel ni las etiquetas se pisan (Task 3).
4. Girar la tableta con el inicio abierto: cambia de disposición sin recargar (Task 3).
5. Historias terminadas que ya no existen (copia antigua o importada): la cuenta nunca pasa del total (Task 1).
6. Doble toque en «¿Quién juega?», en una parada o en «Seguir»: el segundo no abre un mundo ni empieza una historia (Task 2).

---

### Task 1: Reglas del sendero

**Files:**
- Create: `src/trail.js`, `tests/trail.test.js`
- Modify: `build.sh` (`cat src/trail.js` antes de `cat src/app.js`), `index.html`

**Interfaces:**
- Produces: global `Trail` y `module.exports`:
  - `view(worlds, stars: number, finished: object) → { stops: Item[], cabins: Item[], next: string|null, at: string|null }`
  - `Item = { world, state: "done"|"open"|"locked", done: number, total: number }`
  - `worlds` llega ya filtrado por `Library.visibleWorlds`; `stops` son los que no tienen `long`, `cabins` los `long`, en su orden.
  - `next`: id de la primera parada `open`; si no hay, de la primera cabaña `open`; si no, `null`.
  - `at` (dónde está la mascota): `next`; si es `null`, la última parada no `locked`; si no hay paradas, la última cabaña; sin mundos, `null`.

- [ ] **Step 1: Pruebas que fallan** en `tests/trail.test.js`:

```js
function w(id, need, n, long) {
  var stories = []; for (var i = 1; i <= n; i++) stories.push({ id: id + i });
  return { id: id, unlockStars: need, stories: stories, long: long };
}
var ALL = [w("a", 0, 3), w("b", 6, 3), w("c", 14, 3), w("x", 0, 2, true), w("y", 0, 2, true)];
function fin(s) { var o = {}; s.split(" ").filter(Boolean).forEach(function (k) { o[k] = true; }); return o; }
function states(v) { return v.stops.map(function (i) { return i.state + ":" + i.done; }); }

test("sin empezar: la primera parada", function () {
  var v = Trail.view(ALL, 0, {});
  assert.deepEqual(states(v), ["open:0", "locked:0", "locked:0"]);
  assert.equal(v.next, "a"); assert.equal(v.at, "a");
  assert.deepEqual(v.cabins.map(function (i) { return i.world.id; }), ["x", "y"]);
});
test("a medias: la primera abierta con historias sin terminar", function () {
  var v = Trail.view(ALL, 8, fin("a1 a2 a3 b1"));
  assert.deepEqual(states(v), ["done:3", "open:1", "locked:0"]);
  assert.equal(v.next, "b");
});
test("esperando estrellas: lleva a una historia larga", function () {
  var v = Trail.view(ALL, 5, fin("a1 a2 a3 x1 x2"));
  assert.equal(v.next, "y"); assert.equal(v.at, "y");
});
test("todo lo abierto terminado: sin destino, mascota en la última parada abierta", function () {
  var v = Trail.view(ALL, 8, fin("a1 a2 a3 b1 b2 b3 x1 x2 y1 y2"));
  assert.equal(v.next, null); assert.equal(v.at, "b");
});
test("solo largas y solo cortas", function () {
  var long = Trail.view(ALL.slice(3), 0, {});
  assert.deepEqual(long.stops, []); assert.equal(long.next, "x");
  assert.equal(Trail.view(ALL.slice(3), 0, fin("x1 x2 y1 y2")).at, "y");
  var short = Trail.view(ALL.slice(0, 3), 5, fin("a1 a2 a3"));
  assert.deepEqual(short.cabins, []); assert.equal(short.next, null); assert.equal(short.at, "a");
  assert.equal(Trail.view([], 0, {}).at, null);
});
test("lo terminado que ya no existe no cuenta", function () {
  var v = Trail.view(ALL, 0, fin("a1 a9 zz1"));
  assert.equal(v.stops[0].done, 1); assert.equal(v.stops[0].total, 3);
});
```

- [ ] **Step 2:** `node --test tests/trail.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `src/trail.js` y añadirlo a `build.sh`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add src/trail.js tests/trail.test.js build.sh index.html && git commit -m "feat: reglas del sendero del inicio"`

### Task 2: Mapa y panel

**Files:**
- Modify: `src/app.js` (`renderHome`, `show`), `src/styles.css`, `src/content.js` (`UI`), `index.html`
- Test: `tests/trail.test.js`

**Interfaces:**
- Consumes: `Trail.view`, `Mascots.html`, `mission()`, acciones ya existentes `switch`, `poke`, `discover`, `collection`, `practice`, `mascots`, y los atributos `data-world` / `data-locked` que el listener ya atiende.
- Produces: en `app.js`, `homeMapHtml(v)` y `homePanelHtml(v)`; la clase `on-home` en `<html>` cuando el inicio está activo.
- Marcado:

```
div.home
  div.home-map            (.no-trail si no hay paradas)
    svg.trail.trail-land, svg.trail.trail-port   (viewBox="0 0 100 100" preserveAspectRatio="none", aria-hidden, vector-effect="non-scaling-stroke")
    button.stop.is-{done|open|locked}[.is-next]  (data-world | data-locked; aria-label)
    button.cabin.is-{…}[.is-next]
    div.map-mascot         (aria-hidden; sin captura de toques)
  div.home-panel
    mascot-btn[data-act=poke], saludo, nivel, botón switch
    chips de estrellas, monedas y racha
    misiones (las cuatro de hoy)
    button.btn.follow[data-world=next]   (solo si v.next)
    discover, collection, practice (solo es), mascots
```

- Textos (`es` / `en`): `greet` «¡Hola, {n}!» / “Hi, {n}!”; `follow` «Seguir: {n}» / “Keep going: {n}”; `stopDone` «terminado, {n}» / “finished, {n}”; `stopOpen` «abierto, {n}» / “open, {n}”; `stopLocked` «cerrado, pide {n} estrellas» / “locked, needs {n} stars”. El nombre accesible es «{mundo}: {estado}», con `{n}` = «2 de 3» / “2 of 3” en terminado y abierto (`ofCount` «de» / “of”).

- [ ] **Step 1: Pruebas que fallan**, añadidas a `tests/trail.test.js` (con `body(nombre)` como en `tests/mascots.test.js`):
  - `el inicio usa las reglas y ya no la barra`: `renderHome` casa `/Trail\.view\(/`, `/homeMapHtml\(/`, `/homePanelHtml\(/` y no casa `/hudHtml\(/`.
  - `el panel trae todo`: `homePanelHtml` contiene `data-act="poke"`, `data-act="switch"`, `data-act="discover"`, `data-act="collection"`, `data-act="practice"`, `data-act="mascots"`, `mission(` (tres veces o más), `weekGoal` y `follow`.
  - `las paradas abren lo de siempre`: `homeMapHtml` contiene `data-world`, `data-locked="1"` y `aria-label`.
  - `un doble toque no atraviesa pantallas`: `show` casa `/ignoreTapsUntil/`, con `screen-home` y `screen-world`.
  - `el nombre va escapado`: `homePanelHtml` contiene `esc(state.name)`.
  - `el ancho completo solo en el inicio`: `show` casa `/classList\.toggle\("on-home"/`.
  - `sin animación`: ninguna regla de `styles.css` cuyo selector mencione `.stop`, `.cabin` o `.trail` tiene `animation`.
- [ ] **Step 2:** `node --test tests/trail.test.js` → FAIL.
- [ ] **Step 3: Implementar.**
  - `show`: si el destino es `screen-home` o `screen-world`, `ignoreTapsUntil = Math.max(ignoreTapsUntil, Date.now() + 400)`. Se conservan las protecciones que ya hay. Los guiones de Playwright esperan 450 ms tras cada cambio de pantalla.
  - Las posiciones de la maqueta son un punto de partida: los nombres reales son largos («Submarino de las Profundidades», «Camino del Desierto») y van también en «Seguir». La mascota va a la izquierda o a la derecha según la parada, sin salirse del mapa; las etiquetas pueden ocupar dos líneas.
  - Posiciones: cada parada y cabaña lleva `--x`, `--y` (acostada) y `--px`, `--py` (parada) en porcentaje, tomadas de la maqueta; las dos rutas SVG pasan por los mismos puntos. Las paradas se asignan en orden; con menos de cinco se usan las primeras. Con `.no-trail`, sin SVG y las cabañas centradas.
  - `.home`: con `(orientation: landscape) and (min-width: 900px)`, mapa y panel de 440 px lado a lado y alto de la ventana menos el relleno de `.app` (`100dvh`, con `100vh` de respaldo; mínimo 640 px; en `.on-home` se puede reducir ese relleno); si no, mapa arriba (mínimo 640 px) y panel debajo en dos columnas.
  - Por debajo de 600 px de ancho: paradas y cabañas en columna, sin SVG ni mascota del mapa, y el panel en una columna.
  - `.on-home .app { max-width: none; }`.
  - Versión compacta de las misiones en `.home-panel .mission` (hoy miden unos 72 px y las cuatro no caben).
  - `vector-effect` no se hereda: va en cada `path`.
  - `tests/skin.test.js`: la expresión de «los estados no usan opacity» también debe casar `.is-locked`.
  - Estados: hecho con `--c-ok-bg` y «✓» (`Icons.svg("check")`); cerrado con `--c-locked-*`, borde discontinuo y candado, sin `opacity` ni `filter` (lo prohíbe `tests/skin.test.js`: el emoji se distingue por el fondo y el candado); destino con `--c-gold`.
  - Borrar de `renderHome` las tarjetas de mundos y la fila de botones antigua, y los estilos que queden sin uso (`.map`).
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add src tests index.html && git commit -m "feat: inicio con sendero y panel"`

### Task 3: Revisión visual y documentación

**Files:**
- Modify: `README.md` (describir el inicio; `src/trail.js` en Desarrollo), `docs/08-roadmap.md` (fila en «Ya hecho»), y lo que la revisión obligue a corregir.

- [ ] **Step 1: Capturas** con un script desechable fuera del repo: sin empezar, a medias, esperando estrellas, todo terminado, solo largas, solo cortas, inglés, letra grande con dislexia y nombre de 20 caracteres; a 1280×800 y 800×1280, de día y de noche. Además, a 1280×700, 800×1180 y 390×844.
- [ ] **Step 2: Comprobar en el navegador,** en cada tamaño: ninguna pareja de `.stop`, `.cabin`, `.map-mascot` y `.home-panel` se solapa (salvo la mascota con su parada); no hay desplazamiento horizontal; a 1280×800 y 800×1280 con letra normal tampoco vertical; ningún botón mide menos de 64 px. Girar (cambiar el tamaño sin recargar) recoloca todo. La mascota se prueba junto a **cada** parada y cabaña, en ambas orientaciones, y con «Seguir: Submarino de las Profundidades». Un doble toque real en «¿Quién juega?», en una parada y en «Seguir» no atraviesa. Cada parada, cabaña, «Seguir» y botón del panel abre lo suyo, sin errores de consola.
- [ ] **Step 3:** Mirar cada captura, incluido que la carpa, la fogata y los pinos del escenario real no estorben al camino ni a las etiquetas. Corregir, reconstruir y repetir.
- [ ] **Step 4:** `node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add README.md docs/08-roadmap.md src tests index.html && git commit -m "docs: inicio con sendero en README y hoja de ruta"`

La prueba en la Fire se hace después de publicar.
