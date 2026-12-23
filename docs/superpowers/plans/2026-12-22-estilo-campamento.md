# Estilo campamento de lectura — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todas las pantallas y diálogos con el estilo nuevo (tokens día/noche, bordes marcados, Nunito, iconos SVG, escenario de campamento), sin cambiar distribución, lógica ni datos.

**Architecture:** Se cambia la piel sobre lo que hay. `src/styles.css` define los tokens y las piezas; un archivo nuevo, `src/icons.js`, da los iconos como cadenas SVG; el escenario es marcado fijo en `src/shell.html`; `build.sh` incrusta la fuente.

**Tech Stack:** HTML, CSS y JS puros; `node --test`; `build.sh` (bash). Sin dependencias nuevas.

**Commits:** terminan con la línea `Co-Authored-By` del modelo que implemente.

**Spec:** `docs/superpowers/specs/2026-12-22-estilo-campamento-design.md`. Maqueta: `docs/superpowers/mockups/2026-12-22-estilo.html`, dirección A.

## Global Constraints

- Un solo `index.html`, que funciona sin internet. Tras tocar `src/`: `bash build.sh`; `index.html` se commitea con el cambio (CI lo comprueba).
- Sin cambios de distribución, lógica, datos guardados ni recompensas. Se conservan `data-act`, `data-*`, ids y los valores `light`/`dark`.
- No se tocan `--font-read`, `readFont`, `readScale`, ni el texto de las historias (de él salen los audios).
- Día / noche: fondo `#d4ecd9`/`#14293a`, superficie `#fdf6e6`/`#1f3b46`, principal `#2f7d4f`/`#7ad19a`, tinta `#1c2b24`/`#f3f6ee`, acento `#ffc53d` en ambos.
- Contraste 4.5:1 en texto; 3:1 en bordes e iconos que informan. Estados con tokens, no con `opacity` sobre texto.
- Sin `backdrop-filter`, `blur` ni sombras difusas. Solo se animan `transform` y `opacity` (y el ancho de `.bar`, que ya existe).
- Objetivos táctiles de quien lee: 64 px como mínimo.
- Textos nuevos en `es` y `en`.
- Nada de datos familiares en el repo (es público): perfiles de prueba `Ana` y `Leo`.

## Review Focus

1. Texto al tamaño máximo y letra dislexia en vertical: nada se corta ni se sale; los botones pasan a otra línea (Task 6).
2. El micrófono cambia de rótulo a mitad de frase (Leer → Listo → Otra vez): el icono no desaparece (Task 5).
3. De noche, aviso emergente, respuestas y avisos de error se leen (Task 1).
4. El escenario no intercepta toques ni tapa contenido al desplazar (Task 3).
5. Nombre de 20 caracteres en la barra superior a 800 px: la barra envuelve sin solaparse (Task 6).

---

### Task 1: Tokens, piezas y aviso emergente

**Files:**
- Modify: `src/styles.css`, `src/app.js` (color del botón «Eliminar»), `build.sh` (`theme-color` → `#d4ecd9`), `index.html` (generado)
- Test: `tests/skin.test.js` (nuevo)

**Interfaces:**
- Produces: tokens en `:root` y `[data-theme="dark"]`. Se conservan los nombres `--c-*` actuales y se añaden `--c-primary-ink`, `--c-accent-ink`, `--c-focus`, `--c-ok-bg`, `--c-ok-ink`, `--c-ok-line`, `--c-bad-bg`, `--c-bad-ink`, `--c-bad-line`, `--c-locked-bg`, `--c-locked-ink`, `--c-locked-line`, `--c-toast-bg`, `--c-toast-ink`, `--c-lit-bg`, `--c-lit-ink`, `--c-doubt-bg`, `--c-doubt-ink`, `--c-warm-bg`, `--c-hot-bg`, `--c-scrim`. Los tokens del escenario (`--c-scene-*`) los añade la Task 3 en los mismos dos bloques.

- [ ] **Step 1: Escribir las pruebas que fallan** en `tests/skin.test.js`. Leer `src/styles.css`, separar los bloques `:root{…}` y `[data-theme="dark"]{…}` (token → valor) del resto, con una función de contraste WCAG local.

```js
var PAIRS_TEXT = [["ink","bg"],["ink","surface"],["ink","surface-2"],["ink-soft","surface"],
  ["primary-ink","primary"],["accent-ink","accent"],["ok-ink","ok-bg"],["bad-ink","bad-bg"],
  ["locked-ink","locked-bg"],["toast-ink","toast-bg"],["lit-ink","lit-bg"],["doubt-ink","doubt-bg"],
  ["ink","warm-bg"],["ink","hot-bg"],["ink-soft","ok-bg"],["ink-soft","bad-bg"],
  ["ink-soft","locked-bg"],["primary","surface"],["bad-ink","surface"]];
var PAIRS_EDGE = [["focus","bg"],["focus","surface"],["ok-line","surface"],["bad-line","surface"],["locked-line","surface"]];
```

  - `contraste de texto >= 4.5 en día y noche` sobre `PAIRS_TEXT`; `bordes informativos >= 3` sobre `PAIRS_EDGE`.
  - `valores base del diseño`: `bg`, `surface`, `primary`, `ink`, `accent` iguales a los de Global Constraints.
  - `sin colores fijos fuera de los tokens`: el resto no casa `/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|[:\s,(](white|black)(?![\w-])/i`.
  - `sin backdrop-filter ni blur`.
  - `los estados no usan opacity`: las reglas cuyo selector contiene `[disabled]`, `:disabled`, `.locked` o `.mission.done` no declaran `opacity` (salvo `opacity: 1`) ni `filter`.
  - `aviso oculto del todo`: la regla `.toast` contiene `opacity: 0`, `pointer-events: none` y `translateY(calc(100% + 40px))`, y no `visibility` ni `display` (es `role="status"`: debe seguir en el árbol de accesibilidad); `.toast.show` contiene `opacity: 1`.

- [ ] **Step 2:** `node --test tests/skin.test.js` → FAIL.
- [ ] **Step 3: Implementar** en `src/styles.css`.
  - `html, body`: fondo liso `var(--c-bg)`. Quitar el degradado de `.map`.
  - `.card, .btn, .read-card, .hud, .sheet, .mission, .mc, .icon-btn, .chip, .bar, .timer, .collect-item`: borde `3px solid var(--c-line)`, radio amplio, sombra `0 6px 0 var(--c-line)` (menor en chips y barras); `:active` baja el elemento y reduce la sombra. `--c-line` es la tinta oscura del borde.
  - `.btn.primary`: acento. `.btn.accent`: principal (para que no haya dos amarillos juntos). `.btn.ghost`: superficie, con borde y sombra como los demás.
  - `.seg button.on`, `.mc.correct .key`, `.mc.wrong .key`, `.feedback`, `.pw.*`, `.mc.warm/.hot`, `.overlay`: su par de tokens. Quitar las reglas sueltas `[data-theme="dark"] …`.
  - Bloqueado: `border-style: dashed`, `--c-locked-*`, sin `filter` ni `opacity`.
  - `.icon-btn`: 64×64. `.text-peek summary`: `min-height: var(--tap)`.
  - `.toast`: oculto con `opacity: 0; pointer-events: none` y `transform: translateX(-50%) translateY(calc(100% + 40px))`, sin `visibility`; fondo y tinta `--c-toast-*`.
  - Rojo y dorado sueltos: `.timer.low`, `.chip.gold` y el `style="color:var(--c-red)"` del botón «Eliminar» en `src/app.js` pasan a tokens (`--c-bad-ink` para el rojo).
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add src/styles.css src/app.js tests/skin.test.js build.sh index.html && git commit -m "feat: colores por tokens y piezas con borde marcado; el aviso vacío ya no asoma"`

### Task 2: Nunito incrustada

**Files:**
- Create: `src/fonts/nunito-latin-800-normal.woff2`, `src/fonts/nunito-latin-900-normal.woff2`, `src/fonts/OFL.txt` (copiados de `../mathgames/fonts/`)
- Modify: `build.sh`, `src/styles.css`, `index.html`
- Test: `tests/skin.test.js`

**Interfaces:**
- Produces: token `--font-ui: "Nunito", var(--font-body)`.

- [ ] **Step 1: Pruebas que fallan:**
  - `index.html incrusta la fuente y su licencia`: contiene dos `src:url(data:font/woff2;base64,` y el texto `Copyright 2016 The Nunito Project Authors` y `SIL Open Font License`.
  - `Nunito no toca lo que se lee`: ninguna regla con `var(--font-ui)` tiene en su selector `.mc`, `.story-text`, `.practice-sentence`, `.practice-big` ni `.read-card h2`.
- [ ] **Step 2:** `node --test tests/skin.test.js` → FAIL.
- [ ] **Step 3:** En `build.sh`, dentro de `<style>` y antes de `styles.css`: un comentario con el copyright y «SIL Open Font License, Version 1.1, https://openfontlicense.org», y dos `@font-face` (familia `Nunito`, pesos 800 y 900, `font-display: swap`) con `base64 < archivo | tr -d '\n'`. En `styles.css`, aplicar `--font-ui` a `.btn, h1, .sheet > h2, section > h2, .sec-head h2, .plate, .chip, .eyebrow, .hud .who, .seg button, .toast`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS. `index.html` crece unos 70 KB.
- [ ] **Step 5:** `git add src/fonts build.sh src/styles.css tests/skin.test.js index.html && git commit -m "feat: Nunito en controles y títulos, dentro de index.html"`

### Task 3: Escenario y superficies para el texto suelto

**Files:**
- Modify: `src/shell.html`, `src/styles.css`, `src/app.js` (`renderProfiles`, `renderHome`, `renderWorld`, `renderPracticeList`, `finishSession`, `renderLock`, `renderParentsHome`, `renderProfileForm`), `index.html`
- Test: `tests/skin.test.js`

**Interfaces:**
- Produces: `<div class="scene" aria-hidden="true">` antes de `.app`; clases `.panel` (bloque con superficie y borde) y `.plate` (etiqueta con superficie para un título o nota suelta).

- [ ] **Step 1: Pruebas que fallan:**
  - `el escenario está fuera de .app y no captura toques`: en `shell.html`, `class="scene" aria-hidden="true"` aparece antes de `class="app"`; la regla `.scene` tiene `position: fixed` y `pointer-events: none`; `.app` tiene `position: relative` y un `z-index` mayor.
  - `el escenario no usa colores fijos`: `shell.html` no casa `/#[0-9a-f]{3,8}\b|rgba?\(|fill="(?!none|currentColor)/i`.
  - `escenario quieto`: ninguna regla `.scene…` declara `animation`.
- [ ] **Step 2:** `node --test tests/skin.test.js` → FAIL.
- [ ] **Step 3: Implementar.**
  - Escenario en capas, cada una un SVG con su ancla, para que en vertical no se recorte nada: colinas (ancho completo abajo, `preserveAspectRatio="none"`), pinos izquierdos, pinos derechos, carpa, fogata y cielo (sol; con `[data-theme="dark"]`, luna y estrellas). Formas de la función `camp()` de la maqueta (`pine`, colinas, carpa, fogata). Colores por clase con tokens `--c-scene-*`.
  - `.panel`: envolver el `center-col` de resultado, candado, zona de padres y formulario de perfil.
  - `.plate`: título y notas de «¿Quién juega?» (`h1`, `noProfiles`, `storageNote`), los `h2` del inicio, `h1` y subtítulo de la lista de historias y de la práctica.
  - `.data-warning`: fondo `var(--c-surface)`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add src/shell.html src/styles.css src/app.js tests/skin.test.js index.html && git commit -m "feat: escenario de campamento de día y de noche"`

### Task 4: Iconos propios en las pantallas de quien lee

**Files:**
- Create: `src/icons.js`
- Modify: `build.sh` (`cat src/icons.js` antes de `app.js`), `src/app.js`, `src/styles.css`, `index.html`
- Test: `tests/icons.test.js` (nuevo)

**Interfaces:**
- Produces: global `Icons` y `module.exports`:
  - `Icons.NAMES: string[]`
  - `Icons.svg(name: string, label?: string): string` — `<svg class="ui-ic ic-<name>" viewBox="0 0 24 24">`; sin `label`, `aria-hidden="true"`; con `label`, `role="img" aria-label="<label escapada>"`. Lanza `Error` si el nombre no existe.
  - Nombres: `close lock unlock warning plus users user-report star star-empty coin flame target book check trophy calendar map compass album mic voice speaker feather hourglass stopwatch bulb question crystal chat letters puzzle image link search detector chart ear refresh party note`.
- Trazo `currentColor`, ancho 2.2, extremos redondos; `.ui-ic` mide `1.25em`. `star` y `coin` van rellenos en amarillo (`--c-gold`) con borde.

- [ ] **Step 1: Pruebas que fallan:**

```js
test("cada nombre da un svg oculto a lectores", function () {
  Icons.NAMES.forEach(function (n) { assert.match(Icons.svg(n), /^<svg [^>]*aria-hidden="true"/); });
});
test("con rótulo es una imagen con nombre escapado", function () {
  assert.match(Icons.svg("star", 'a"b<'), /role="img" aria-label="a&quot;b&lt;"/);
});
test("nombre desconocido falla", function () { assert.throws(function () { Icons.svg("nada"); }); });
test("los nombres usados en app.js existen", function () {
  var src = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  (src.match(/Icons\.svg\("([^"]+)"/g) || []).forEach(function (m) {
    assert.ok(Icons.NAMES.indexOf(m.split('"')[1]) >= 0, m);
  });
});
```

- [ ] **Step 2:** `node --test tests/icons.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `src/icons.js`. Toda llamada lleva el nombre literal (`Icons.svg("…")`), también cada entrada de `taskBadge`, para que la prueba las vea. Usarlo en: `hudHtml` (estrella, moneda, racha con `t("stars")`, `t("coins")`, `t("streak")` como rótulo; botón de cambiar jugador), `renderProfiles` (libro de cabecera, aviso, candado), `renderHome` y `mission(ic, …)` (`ic` llega como SVG ya hecho: `mission(Icons.svg("book"), …)`; cumplida → `Icons.svg("check")`), botones de sección, `worldCard` (candado, estrella; `unlockAt` sin ⭐ en `content.js` `es`/`en` y el icono detrás), `renderWorld` (candado, estrella, cronómetro), `timerHtml`, `renderSection`, `textPeekHtml`, `renderTask`, `renderDetector`, `taskBadge` (quiz `question`, predict `crystal`, vocab `chat`, missing `letters`, syllable `puzzle`, wordimage `image`, sentence `link`, spellfix `search`, retell `voice`, detector `detector`), `finishSession` (fila de estrellas `star`/`star-empty`, chips, nivel `party`, mundo `map`, repaso, racha).
  - Cerrar (`✕`) pasa a `Icons.svg("close")` con `aria-label="' + t("close") + '"` en el botón.
  - `easyOn`: quitar 🪶 en `content.js` `es`/`en` y poner el icono en el chip.
  - Se quedan: `world.emoji`, `story`, `BADGES`, `state.avatar`, banderas, `difficultyDots`, flechas `→ ←`, y los emojis dentro de `fb.innerHTML`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** `git add src/icons.js tests/icons.test.js build.sh src/app.js src/content.js src/styles.css index.html && git commit -m "feat: iconos propios en las pantallas de lectura"`

### Task 5: Iconos en práctica, padres, diálogos, avisos y confeti

**Files:**
- Modify: `src/app.js`, `src/content.js` (solo el objeto `UI`), `src/styles.css`, `index.html`
- Test: `tests/icons.test.js`

**Interfaces:**
- Consumes: `Icons.svg(name, label?)` de la Task 4.
- Produces: `toast(msg: string, icon?: string)` (icono + `esc(msg)`); en `app.js`, `setMicLabel(button, text, icon)` que escribe `innerHTML` con icono y texto.

- [ ] **Step 1: Pruebas que fallan:**
  - `app.js no dibuja emojis en controles`: decodificar los `\uXXXX` del fuente y revisar línea por línea, saltando las líneas de comentario (`//`, `/*`, `*`) y el comentario al final de línea (hay ✓ y ✕ en comentarios), y excluyendo las que casen `/fb\.innerHTML|randomPraise\(\)|state\.avatar/`, contra `/[\u2300-\u23FF\u2600-\u26FF\u2700-\u2757\u2B00-\u2BFF\uFF0B]|[\u{1F000}-\u{1FAFF}]/u` → ninguna coincidencia.
  - `textos de controles sin emoji`: cargar `UI` como hace `tests/helpers/load-content.js` (devolviendo `UI`) y comprobar que en `es` y `en` no traen emoji ni `✓`: `practiceRead practiceHear practiceDone practiceAgain practiceAdultOk easyOn unlockAt jokerUsed bonusStar readingsNote`.
  - `el micrófono no pierde el icono`: `app.js` no casa `/\b(mic|review)\.textContent\s*=/`.
- [ ] **Step 2:** `node --test tests/icons.test.js` → FAIL.
- [ ] **Step 3: Implementar.**
  - Práctica: `practiceHead`, botones de `renderPracticeSentence`, `micIdle` y `onStart` (con `setMicLabel`: `mic` para leer, `check` para «Listo»), `drawReview` (altavoz con `aria-label="' + t("practiceHear") + '"`; final y pausa con `Icons.svg("star")` grande), `renderPracticeList`. Si algún `textContent` más escribe un rótulo de botón con icono (en `reviewListen`, por ejemplo), usar `setMicLabel`.
  - Padres: `renderLock`, `renderParentsHome` (título `unlock`, avisos `warning`, voz `mic`, Vosk `ear`, voces `speaker`, nuevo perfil `plus`), `voicesCardHtml`, `readingHtml` (`chart`), `parentSheet` (`user-report`, chips, práctica `voice`, historial `star`), `collectionSheet` (`album`), `discoverSheet` (`compass`, `refresh`), `vocabSheet` (`chat`, `note`).
  - Avisos: `toast("🔒 " + …)` → `toast(…, "lock")`; sin voz → `speaker`; `jokerUsed` → `stopwatch`; sorpresa → `star`.
  - Confeti: `el("div", "confetti c" + (i % 5))` sin texto; `.confetti` de 10×14 px y cinco colores por tokens.
  - `content.js`: quitar 🎤 🔊 ✓ ⏱️ ⭐ de las claves listadas en el Step 1; `readingsNote` pasa a nombrar «Estuvo bien» / “That was right”.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS (incluida `voice-coverage`: los textos de historias no cambiaron).
- [ ] **Step 5:** `git add src/app.js src/content.js src/styles.css tests/icons.test.js index.html && git commit -m "feat: iconos propios en práctica, padres, avisos y confeti"`

### Task 6: Revisión visual y documentación

**Files:**
- Modify: `README.md` (sección «Desarrollo»: `src/icons.js`, `src/fonts/`, tokens en `styles.css`), `docs/08-roadmap.md` (fila en «Ya hecho»), y lo que la revisión obligue a corregir.

- [ ] **Step 1: Capturas** con un script desechable fuera del repo (Playwright de `../mathgames/node_modules`, `locale: "es-CO"`, perfiles `Ana` y `Leo`). Pantallas: ¿quién juega?, inicio, lista de historias, lectura, pregunta acertada y fallada, resultado, práctica (lista, frase, pausa), candado, zona de padres, formulario, informe, lecturas, colección, descubre, vocabulario, aviso emergente. A 1280×800 y 800×1280, de día y de noche.
- [ ] **Step 2:** Repetir lectura, pregunta y práctica con `readScale: "large"` + `readFont: "dyslexia"`, con un perfil en inglés y con un nombre de 20 caracteres.
- [ ] **Step 3: Mirar cada captura** contra la maqueta y el Review Focus: nada cortado ni solapado, ningún texto directo sobre el dibujo, botones de quien lee de 64 px o más, ningún emoji en controles, sin errores de consola. Corregir, reconstruir y repetir.
- [ ] **Step 4:** `node --test tests/*.test.js` → PASS; `bash build.sh && git status --short` no deja `index.html` pendiente tras el commit.
- [ ] **Step 5:** `git add README.md docs/08-roadmap.md src tests index.html && git commit -m "docs: estilo de campamento en README y hoja de ruta"`

La prueba en la Fire se hace después de publicar y queda como pendiente en la descripción del PR.
