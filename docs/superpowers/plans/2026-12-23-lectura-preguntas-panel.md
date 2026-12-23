# Lectura y preguntas con panel al lado — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lectura, preguntas y detector caben en la tableta con un panel al lado, y las respuestas se marcan con ✓ y ✕.

**Architecture:** La regla de marcas es una función pura en `src/tasks.js`. `src/app.js` pinta las tres pantallas como `.lesson` (cabecera, cuerpo que se desplaza, pie con aviso y botones); `src/styles.css` coloca esas tres zonas según orientación y tamaño.

**Tech Stack:** HTML, CSS y JS puros; `node --test`; `build.sh`. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-lectura-preguntas-panel-design.md`
**Maqueta:** `docs/superpowers/mockups/2026-12-23-lectura.html` (opción A)

## Global Constraints

- Tras tocar `src/`: `bash build.sh` y se commitea `index.html`.
- No cambian las reglas, los puntos, las misiones, los datos guardados ni el registro de ayudas.
- La práctica en voz alta (leer, pausa y repaso) no cambia, aunque comparte `#screen-session`, `.sec-head` y `.read-card`: ningún estilo nuevo se aplica fuera de `.lesson`.
- «Volver al texto» sigue cerrado hasta que se toca. La letra de lectura (tipo, tamaño, espaciado) no cambia.
- A 1280×800, 800×1280, 1280×680 y 800×1160 la página no se desplaza, con letra normal y con letra grande para dislexia.
- La mascota no aparece al leer ni antes de responder.
- Colores solo por tokens; iconos de `Icons`; textos nuevos en `es` y `en`; tocables de 64 px como mínimo.
- Historias, preguntas y opciones de `CONTENT` no se tocan.
- Repo público: perfiles de prueba `Ana` y `Leo`.
- Los commits terminan con la línea `Co-Authored-By` del modelo que implemente.

## Review Focus

1. El aviso más largo (fallo + pista + definición + dato curioso), parada y con letra grande: el cuerpo conserva al menos el 40 % del alto y «Siguiente» se ve entero (Task 2).
2. Girar la tableta con una pregunta ya respondida: cambia de disposición, conserva respuesta y aviso, y el difuminado se actualiza (Task 2).
3. Detector (6 opciones) con letra grande: todas se alcanzan desplazando y los mensajes de tibio/caliente no mueven la página (Task 2).
4. Cronómetro activo a 1280×680: caben en el panel cerrar, progreso, reloj, «Escuchar», «Texto fácil», comodín y «Siguiente» (Task 2).
5. Salir con ✕ a mitad de lectura, o entrar a la práctica en voz alta: el inicio y la práctica se ven como antes (Task 2).

---

### Task 1: Marcas ✓/✕ y avisos sin emoji

**Files:**
- Modify: `src/tasks.js`, `src/app.js` (`answer`, `detectorTap`), `src/content.js` (bloques `UI.es` y `UI.en`), `src/styles.css` (junto a `.mc.correct`)
- Test: `tests/tasks.test.js`, `tests/icons.test.js`

**Interfaces:**
- Produces: `Tasks.optionMarks(count: number, chosen: number, answer: number): Array<"ok"|"no"|"chosen"|null>`; textos `markRight`, `markWrong`, `markChosen`; clases `.mc.chosen` y `.sr-only`.

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/tasks.test.js
test("marcas de una respuesta", function () {
  assert.deepEqual(Tasks.optionMarks(4, 2, 2), [null, null, "ok", null]);
  assert.deepEqual(Tasks.optionMarks(4, 0, 2), ["no", null, "ok", null]);
  assert.deepEqual(Tasks.optionMarks(3, 1, -1), [null, "chosen", null]); // adivinar
});
```

```js
// tests/icons.test.js
test("textos de lectura y preguntas sin emoji", function () {
  var UI = new Function(fs.readFileSync(path.join(__dirname, "../src/content.js"), "utf8") + "; return UI")();
  var bad = [];
  ["es", "en"].forEach(function (lang) {
    ["correct", "wrong", "showAnswer", "yourGuess", "didYouKnow", "predictIntro", "detectorSweep",
      "sigCold", "sigWarm", "sigHot", "sigFound", "markRight", "markWrong", "markChosen"].forEach(function (k) {
      var v = [].concat(UI[lang][k] || "").join(" ");
      if (!v || EMOJI.test(v)) bad.push(lang + "." + k + ": " + v);
    });
  });
  assert.deepEqual(bad, []);
});
```

Además, en «app.js no dibuja emojis en controles», la exención pasa de `/fb\.innerHTML|randomPraise\(\)/` a `/randomPraise\(\)/`.

- [ ] **Step 2: Ver que fallan**

Run: `node --test tests/tasks.test.js tests/icons.test.js`
Expected: FAIL (`optionMarks is not a function`; textos con emoji; líneas de `fb.innerHTML`)

- [ ] **Step 3: Implementar**

- `optionMarks` en `src/tasks.js`; `answer < 0` es pregunta abierta.
- Textos: `markRight` «Correcta»/«Correct», `markWrong` «Incorrecta»/«Incorrect», `markChosen` «Elegida»/«Chosen». Se quitan los emojis de `correct`, `sigCold`, `sigWarm`, `sigHot`, `sigFound` en ambos idiomas.
- `answer()`: las clases salen de `optionMarks` (`ok` → `.correct`, `no` → `.wrong`, `chosen` → `.chosen`). En `.correct` y `.wrong`, `.key` pasa a `Icons.svg("check", t("markRight"))` o `Icons.svg("close", t("markWrong"))`. En `.chosen` la letra se queda y se añade `<span class="sr-only">` con `markChosen`. El aviso conserva su color de hoy.
- `detectorTap()` al acertar: `Icons.svg("check", t("markRight"))` delante del texto de la opción.
- Avisos: 💡 → `Icons.svg("bulb")`, 💬 → `Icons.svg("chat")`, ✨ → `Icons.svg("star")`.
- CSS: `.mc.chosen, .mc.chosen[disabled]` con borde `4px solid var(--c-focus)`, fondo `var(--c-surface-2)` y tinta `var(--c-ink)`; `.sr-only` visualmente oculto.

- [ ] **Step 4: Todo pasa**

Run: `node --test tests/*.test.js && bash build.sh`
Expected: 0 fallos; `Built index.html`

- [ ] **Step 5: Commit**

```bash
git add src tests index.html
git commit -m "feat: respuestas con ✓ y ✕; avisos sin emoji"
```

### Task 2: Disposición con panel

**Files:**
- Modify: `src/app.js` (`show`, `renderSection`, `renderTask`, `renderDetector`, `renderPracticeSentence`, `renderPracticePause`, `drawReview`, `textPeekHtml`, escucha de `toggle`, `answer`, `detectorTap`, caso `toTasks`), `src/styles.css`
- Test: `tests/skin.test.js`

**Interfaces:**
- Consumes: clases de marca de Task 1.
- Produces en `src/app.js`:
  - `paintSession(html: string, isLesson: boolean)`: único que escribe `#screen-session`; pone o quita `in-lesson` en `<html>`.
  - `lessonHtml(progress: number, body: string, note: string, actions: string): string`
  - `updateMore()`: pone `.more` en `.lesson-body` si queda texto por debajo de `.lesson-scroll`.

Estructura que devuelve `lessonHtml` (`timerHtml()` va en la cabecera):

```html
<div class="lesson">
  <div class="lesson-head sec-head"><!-- ✕, barra, reloj --></div>
  <div class="lesson-body read-card"><div class="lesson-scroll"><!-- body --></div></div>
  <div class="lesson-foot">
    <div class="lesson-note"><!-- note --></div>
    <div class="lesson-actions"><!-- actions --></div>
  </div>
</div>
```

Al leer: `note` vacío; `actions` = Escuchar, Texto fácil, comodín, Siguiente. Al preguntar y en el detector: `note` = `<div class="feedback" id="fb" role="status"></div>`; `actions` = `#nextBtn`.

- [ ] **Step 1: Prueba que falla**

```js
// tests/skin.test.js
test("la disposición de lección no alcanza a la práctica", function () {
  var lesson = rules.filter(function (r) { return /lesson/.test(r.sel); });
  assert.ok(lesson.length, "hay reglas de lección");
  lesson.forEach(function (r) {
    r.sel.split(",").forEach(function (s) { assert.match(s, /lesson/, s); });
  });
  var app = read("src/app.js");
  // Un solo acceso a la pantalla: el de paintSession.
  assert.equal(app.split('$("#screen-session")').length - 1, 1);
});
```

- [ ] **Step 2: Ver que falla**

Run: `node --test tests/skin.test.js`
Expected: FAIL «hay reglas de lección»

- [ ] **Step 3: Implementar el marcado**

- Las seis funciones de pintado pasan por `paintSession`; las tres de práctica con `false`. `show(id)` quita `in-lesson` si `id !== "screen-session"`.
- La escucha de `toggle` usa `d.closest(".lesson")` para `peeking` y llama a `updateMore()`.
- `updateMore()` se llama tras pintar, al final de `show("screen-session")` (con la pantalla ya activa: `startSession` pinta antes de mostrarla y oculta mide 0), al desplazar `.lesson-scroll` (escucha en captura), al cambiar de tamaño (`resize`) y después de escribir un aviso.
- En `answer()` y `detectorTap()`, las medidas van después de quitar `hidden` a `#nextBtn` (parada, ese botón agranda el pie y encoge el cuerpo).
- El caso `joker` al leer conserva el `scrollTop` de `.lesson-scroll` tras repintar. «Texto fácil» empieza arriba.
- Fallo en una pregunta: en ese mismo punto, si la opción correcta queda fuera de `.lesson-scroll`, se ajusta su `scrollTop` para mostrarla (no `scrollIntoView`, que mueve la página).
- Doble toque: el `onclick` de `#nextBtn` (preguntas y detector) y el caso `toTasks` fijan `ignoreTapsUntil = Date.now() + 400`.
- El título de la lectura pierde `session.world.emoji` (la práctica lo conserva).

- [ ] **Step 4: Implementar los estilos**

- Base (sin consulta de medios): `.lesson` en columna y la página se desplaza como hoy. Es lo que ve un teléfono.
- `@media (min-width: 600px) and (min-height: 520px)`: `.in-lesson .lesson` mide `100vh - 28px` (y `100dvh - 28px`); `.app`, `body` sin relleno inferior ni `min-height` que provoquen desplazamiento; `.lesson-scroll` con `overflow-y: auto`; `.lesson-note` con `overflow-y: auto` y alto máximo de 30 % parada.
- `@media (orientation: landscape) and (min-width: 900px) and (min-height: 520px)`: rejilla de dos columnas; cuerpo a la izquierda a todo el alto, cabecera y pie a la derecha (panel de 280 px); `.app` hasta 1200 px; aviso en columna (mascota encima); acciones apiladas, con «Siguiente» abajo del todo.
- `.lesson-body.more::after`: degradado a `var(--c-surface)` en el borde inferior, sin capturar toques.

- [ ] **Step 5: Pruebas y compilación**

Run: `node --test tests/*.test.js && bash build.sh`
Expected: 0 fallos; `Built index.html`

- [ ] **Step 6: Comprobar en el navegador**

Abrir `index.html` con las herramientas de Chrome, perfil `Ana` sembrado en `localStorage` (`lecturaventura.save.v2`), historia `dani-3` (tiene el texto más largo).

En 1280×800, 800×1280, 1280×680 y 800×1160, con letra normal y con `readScale:"large"` + `readFont:"dyslexia"`:

- `document.documentElement.scrollHeight <= innerHeight` al leer, antes de responder, tras fallar y con «Volver al texto» abierto.
- El botón «Siguiente» visible cumple `getBoundingClientRect().bottom <= innerHeight`.

Además:

- Recién abierta desde el mapa con letra grande, la primera sección de `dani-3` ya tiene `.more`.
- Con cronómetro, el comodín a mitad del texto no devuelve arriba.
- Doble toque: en la última pregunta de una sección, guardar el centro de `#nextBtn` y hacer dos veces `document.elementFromPoint(x, y).click()`; sigue a la vista la lectura (`[data-act="toTasks"]`).

Más las cinco entradas de Review Focus; de noche; y a 390×844 sin desplazamiento horizontal. Capturas de lectura y pregunta en ambas orientaciones, y de la práctica antes y después (el «antes» sale de `git show main:index.html` guardado en el scratchpad).

- [ ] **Step 7: Commit**

```bash
git add src tests index.html
git commit -m "feat: lectura y preguntas con panel al lado"
```

### Task 3: Resultado y documentación

**Files:**
- Modify: `src/app.js` (`finishSession`), `src/styles.css`, `README.md`, `docs/08-roadmap.md`

**Interfaces:**
- Produces: clases `.result-card` y `.result-emoji` (en lugar de los `style` en línea).

- [ ] **Step 1: Ajustar el resultado**

En pantallas de 600 px de ancho o más y 900 px de alto o menos: emoji y mascota más pequeños y menos aire, hasta que, sin premio ni mundo nuevos y con letra normal, «Volver al mapa» cumpla `getBoundingClientRect().bottom <= innerHeight` a 1280×800, 1280×680 y 800×1280. La mascota sigue midiendo al menos 96 px.

- [ ] **Step 2: Comprobar**

Run: `node --test tests/*.test.js && bash build.sh`
Expected: 0 fallos. En el navegador, repetir la medida del Step 1 terminando una historia ya terminada, y mirar una con premio y mundo nuevos.

- [ ] **Step 3: Documentar**

`README.md`: un apartado breve «Lectura y preguntas» (panel, ✓/✕, desplazamiento). `docs/08-roadmap.md`: cuarta entrega, siguiendo el formato de las anteriores; pendiente la prueba en la Fire.

- [ ] **Step 4: Commit**

```bash
git add src index.html README.md docs
git commit -m "feat: resultado ajustado a la tableta; docs de la cuarta entrega"
```
