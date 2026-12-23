# Avanzar leyendo — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Los mundos se abren por historias distintas terminadas, y desaparecen estrellas, monedas, nivel, racha, sorpresa y misiones del día.

**Architecture:** La regla de apertura es lógica pura en `src/library.js`; `src/trail.js` la recibe como función. `src/app.js` deja de sumar y pintar la economía; los campos guardados quedan quietos.

**Tech Stack:** HTML, CSS y JS puros; `node --test`; `build.sh`. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-sin-puntos-design.md`

## Global Constraints

- Tras tocar `src/`: `bash build.sh` y se commitea `index.html`.
- Mundos cortos, en orden: se abren con 0, 2, 4, 6 y 8 historias distintas terminadas. Cuenta todo `CONTENT.worlds`, nunca `worlds()`.
- Sigue abierto todo mundo cuyas `stars` guardadas alcancen su `unlockStars` (0, 6, 14, 22, 30); `unlockStars` se queda en el contenido.
- `coins`, `stars`, `level`, `xp`, `streak`, `mission` y `badges` guardados no se borran ni se ponen a cero; `defaultGame` y la versión del formato no cambian.
- `state.lastPlayed` y `state.week` se siguen escribiendo; releer suma a la semana.
- Cada entrada nueva de `state.history` lleva `stars: 0` (la versión anterior lo pinta).
- Textos nuevos en `es` y `en`; los textos sin uso se quitan de ambos. Iconos de `Icons`; las historias y las insignias no se tocan.
- No cambian preguntas, registro de lectura, cronómetro, comodines, sonidos ni el confeti del final.
- Nada de «te faltan X».
- Repo público: perfiles de prueba `Ana` y `Leo`.
- Los commits terminan con la línea `Co-Authored-By` del modelo que implemente.

## Review Focus

1. Práctica a medias guardada por la versión anterior (con `coins`, `stars`, `surpriseUsed`): se retoma y termina sin errores (Task 2).
2. Perfil antiguo con 30 estrellas y nada terminado: todo abierto y ningún «¡Se abrió un mundo nuevo!» de más (Task 1).
3. Perfil con historias largas terminadas que pasa a «solo cortas» o a inglés: los mundos siguen abiertos (Task 1).
4. Inicio sin misiones, a 1280×800, 800×1280 y 1280×680: sin huecos raros ni cortes, y «Con 8 historias» cabe en la parada (Task 3).
5. Importar un archivo exportado antes, con monedas, nivel y racha: entra igual y no muestra nada de eso (Task 3).

---

### Task 1: Abrir mundos por historias

**Files:**
- Modify: `src/library.js`, `src/trail.js`, `src/content.js` (mundos y `UI`), `src/app.js` (`stopLabel`, `stopInfo`, `placeHtml`, escucha de clics, `renderHome`, `finishSession`, `unlockedWorldIds`)
- Test: `tests/library.test.js`, `tests/trail.test.js`

**Interfaces:**
- Produces:
  - Campo `unlockStories: 0|2|4|6|8` en los cinco mundos cortos (ausente = 0).
  - `Library.finishedCount(worlds, finished): number`
  - `Library.isWorldOpen(world, count, stars): boolean`
  - `Library.openedBy(worlds, finished, storyId, stars): string[]`: ids que pasan a abiertos al terminar `storyId`; no muta `finished`.
  - `Trail.view(worlds, isOpen, finished)`, con `isOpen(world): boolean`.
  - Textos `stopNeed` «Con {n} historias»/«With {n} stories», `stopLocked` «cerrado, se abre con {n} historias»/«locked, opens with {n} stories», `locked` «Aún cerrado. Se abre al terminar {n} historias.»/«Still closed. It opens after {n} finished stories.».

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/library.test.js
function world(id, need, stars, n) {
  var stories = []; for (var i = 1; i <= n; i++) stories.push({ id: id + i });
  return { id: id, unlockStories: need, unlockStars: stars, stories: stories };
}
var W = [world("a", 0, 0, 3), world("b", 2, 6, 3), world("c", 4, 14, 3), world("d", 8, 30, 3)];
function done(s) { var o = {}; s.split(" ").filter(Boolean).forEach(function (k) { o[k] = true; }); return o; }

test("cuenta historias distintas que existen", function () {
  assert.equal(Library.finishedCount(W, done("a1 b1 zz9")), 2);
  assert.equal(Library.finishedCount(W, undefined), 0);
});
test("un mundo se abre por historias o por estrellas de antes", function () {
  assert.equal(Library.isWorldOpen(W[0], 0, 0), true);
  assert.equal(Library.isWorldOpen(W[1], 1, 0), false);
  assert.equal(Library.isWorldOpen(W[1], 2, 0), true);
  assert.equal(Library.isWorldOpen(W[3], 0, 30), true);
  assert.equal(Library.isWorldOpen(W[3], 7, undefined), false);
  assert.equal(Library.isWorldOpen(W[3], 8, 0), true);
});
test("anuncia solo lo que se abre con esa historia", function () {
  var f = done("a1");
  assert.deepEqual(Library.openedBy(W, f, "a2", 0), ["b"]);
  assert.deepEqual(Object.keys(f), ["a1"]);
  assert.deepEqual(Library.openedBy(W, done("a1 a2"), "a2", 0), []);      // releer
  assert.deepEqual(Library.openedBy(W, done("a1"), "a2", 30), []);        // ya estaba abierto
});
test("el contenido pide 0, 2, 4, 6 y 8 y conserva las estrellas de antes", function () {
  var C = new Function(require("fs").readFileSync(require("path").join(__dirname, "../src/content.js"), "utf8") + "; return CONTENT")();
  assert.deepEqual(C.worlds.map(function (w) { return w.unlockStories; }), [0, 2, 4, 6, 8]);
  assert.deepEqual(C.worlds.map(function (w) { return w.unlockStars; }), [0, 6, 14, 22, 30]);
});
test("cambiar idioma o «solo cortas» no cierra mundos: cuenta todo el contenido", function () {
  var app = require("fs").readFileSync(require("path").join(__dirname, "../src/app.js"), "utf8");
  assert.ok(app.indexOf("Library.finishedCount(CONTENT.worlds,") >= 0);
  assert.ok(app.indexOf("Library.openedBy(CONTENT.worlds,") >= 0);
});
```

```js
// tests/trail.test.js (usa body())
test("lo nuevo se calcula antes de marcar la historia y la insignia", function () {
  var b = body("finishSession");
  function before(a, z) { var i = b.indexOf(a), j = b.indexOf(z); assert.ok(i >= 0 && j >= 0 && i < j, a + " < " + z); }
  before("Library.openedBy(", "state.finished[session.story.id] = true");
  before("!state.badges[session.world.id]", "state.badges[session.world.id] = true");
});
```

`tests/trail.test.js`: cada llamada pasa `open(stars)` en vez del número, con `function open(n) { return function (w) { return n >= w.unlockStars; }; }`; las aserciones de estado no cambian. En «las paradas abren lo de siempre», `/data-locked="1"/` pasa a `/data-locked="/`.

- [ ] **Step 2: Ver que fallan**

Run: `node --test tests/library.test.js tests/trail.test.js`
Expected: FAIL (`finishedCount is not a function`; estados de `Trail.view`)

- [ ] **Step 3: Implementar**

- Las tres funciones en `src/library.js`; `unlockStories` en el contenido.
- En `app.js`, `function worldOpen(world): boolean` junta `Library.finishedCount(CONTENT.worlds, state.finished)` y `state.stars`; la usan `renderHome` y todo lo que hoy compara `unlockStars`.
- La parada cerrada muestra candado y `stopNeed`, y lleva `data-locked="{unlockStories}"`; el aviso al tocarla rellena `locked` con ese número.
- `finishSession` calcula `Library.openedBy(CONTENT.worlds, state.finished, session.story.id, state.stars)` **antes** de marcar `state.finished`, anuncia los que estén en `worlds()` y deja de usar `unlockedWorldIds` (se borra). La insignia se muestra si `!state.badges[session.world.id]`, leído antes de asignarlo.

- [ ] **Step 4: Todo pasa**

Run: `node --test tests/*.test.js && bash build.sh`
Expected: 0 fallos; `Built index.html`

- [ ] **Step 5: Commit**

```bash
git add src tests index.html
git commit -m "feat: los mundos se abren por historias terminadas"
```

### Task 2: Quitar la economía

**Files:**
- Modify: `src/app.js`, `src/practice.js` (`snapshot`), `src/content.js` (`UI`), `src/styles.css`
- Test: `tests/skin.test.js`, `tests/trail.test.js`, `tests/practice.test.js`, `tests/icons.test.js`

**Interfaces:**
- Consumes: `worldOpen(world)` y el anuncio de Task 1.
- Produces: textos `answersLine` «Respuestas: {x} de {n}»/«Answers: {x} of {n}» y `doneMark` «Terminada»/«Finished»; `snapshot` sin `coins`, `stars` ni `surpriseUsed`.

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/skin.test.js
test("ninguna pantalla premia con estrellas, monedas, nivel ni racha", function () {
  var app = read("src/app.js");
  assert.doesNotMatch(app, /Icons\.svg\("(star|star-empty|coin|flame)"/);
  assert.doesNotMatch(app, /state\.(coins|level|streak|mission)\b/);
  assert.doesNotMatch(app, /session\.(coins|stars)\b|maybeSurprise/);
  assert.equal(app.split("state.stars").length - 1, 2);      // abrir mundos y anunciarlos
  assert.doesNotMatch(app, /updateHudLive|addCoins|addStars|checkLevel|levelThreshold|checkWorldUnlock|unlockedWorldIds|COINS_/);
});
test("cada texto que pide app.js existe en los dos idiomas", function () {
  var UI = new Function(read("src/content.js") + "; return UI")();
  var missing = [];
  (read("src/app.js").match(/\bt\("[A-Za-z0-9_]+"\)/g) || []).forEach(function (m) {
    var k = m.slice(3, -2);
    ["es", "en"].forEach(function (l) { if (UI[l][k] === undefined) missing.push(l + "." + k); });
  });
  assert.deepEqual(missing, []);
});
test("los textos de la economía ya no existen", function () {
  var UI = new Function(read("src/content.js") + "; return UI")();
  ["es", "en"].forEach(function (l) {
    ["level", "coins", "stars", "streak", "earned", "againSoon", "totalStars", "totalCoins", "missions",
      "missionRead", "missionCorrect", "missionFinish", "surprise", "bonusStar", "newLevel"].forEach(function (k) {
      assert.equal(UI[l][k], undefined, l + "." + k);
    });
    assert.ok(UI[l].answersLine && UI[l].doneMark, l);
  });
});
```

- `tests/trail.test.js`, «el panel trae todo»: la línea de `mission(` se cambia por `assert.match(b, /weekGoal/)` (ya está) y `assert.doesNotMatch(b, /mission\(|home-chips/)`.
- `tests/practice.test.js` (prueba de `snapshot` cerca de la línea 235): `coins`, `stars` y `surpriseUsed` siguen en la entrada y se afirma `assert.equal("coins" in r, false)`, igual para los otros dos.
- `tests/icons.test.js`: `bonusStar` y `surprise` salen de la lista de claves.

- [ ] **Step 2: Ver que fallan**

Run: `node --test tests/*.test.js`
Expected: FAIL en las dos pruebas nuevas de «premia» y «textos de la economía», en «el panel trae todo» y en la de `snapshot`. La de «cada texto existe» pasa desde el principio; si falla, es una clave que ya faltaba: anotarla aparte.

- [ ] **Step 3: Implementar**

- Se borran: `COINS_*`, `addCoins`, `addStars`, `checkLevel`, `levelThreshold`, `checkWorldUnlock`, `maybeSurprise`, `updateHudLive`, `mission()`, los campos `coins`/`stars`/`surpriseUsed` de `session` y la puesta a cero de `streak` y `mission` en `ensureDailyState` (queda la semana).
- Barra superior e inicio: mascota, nombre y cambiar de jugador; sin «Nivel», sin fichas. El panel deja solo la meta semanal en `.home-missions`, sin el título de misiones; en `styles.css` el área `chips` sale de las tres rejillas (en la base, `grid-template-rows` pasa a `auto auto 1fr`) y se borran `.home-chips`, `.stars` y `.chip.gold` si quedan sin uso.
- Listas de historias y de práctica: terminada = `Icons.svg("check", t("doneMark"))`.
- Final: emoji del mundo, mascota, título, `answersLine` si `session.answered > 0`, insignia, mundos nuevos, botón de repaso y «Volver al mapa».
- Zona de padres: sin estrellas en la lista de perfiles; sin la fila de fichas del informe; en «Últimas aventuras» solo aciertos.
- Adornos: «¿Sabías que…?» usa `compass`; la pausa y el final del repaso usan `book`.

- [ ] **Step 4: Todo pasa**

Run: `node --test tests/*.test.js && bash build.sh`
Expected: 0 fallos; `Built index.html`

- [ ] **Step 5: Commit**

```bash
git add src tests index.html
git commit -m "feat: sin estrellas, monedas, nivel, racha ni misiones del día"
```

### Task 3: Comprobar en el navegador y documentar

**Files:**
- Modify: `README.md`, `docs/08-roadmap.md`, `docs/01-evidence-review.md`; `src/styles.css` solo si la comprobación lo pide

- [ ] **Step 1: Navegador**

`index.html` con las herramientas de Chrome y perfiles sembrados en `localStorage` (`lecturaventura.save.v2`), a 1280×800, 800×1280 y 1280×680:

- Perfil nuevo: la segunda parada dice «Con 2 historias»; al tocarla sale el aviso con 2.
- Terminar la segunda historia distinta anuncia el mundo nuevo y la parada se abre; releer no anuncia nada ni repite la insignia.
- Inicio sin cortes, solapes ni huecos grandes en el panel (mirar la captura a 1280×800, con `align-content: space-between`); `document.documentElement.scrollHeight <= innerHeight` con letra normal.
- Las entradas 1, 3, 4 y 5 de Review Focus. Para la 1, sembrar en `practice.resumes` una práctica a medias con `coins`, `stars` y `surpriseUsed`, retomarla y terminarla.
- Capturas de inicio, final de historia y zona de padres.

Expected: todo como se describe, sin errores en la consola.

- [ ] **Step 2: Documentar**

`README.md`: en «Perfiles», «Inicio» y donde nombre estrellas, monedas, racha o misiones, describir la regla nueva. `docs/08-roadmap.md`: fila en «Ya hecho» y R-12 resuelta en «Decisiones pendientes». `docs/01-evidence-review.md`: las dos fuentes de la spec, marcadas «para revisión, leídas solo en resumen».

- [ ] **Step 3: Commit**

```bash
git add README.md docs src index.html
git commit -m "docs: avanzar leyendo, en README, hoja de ruta y evidencia"
```
