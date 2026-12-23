# Registrar apoyos y respuestas (entrega 2.3) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la app registre en `game.log` cada frase, pregunta y sección, con los apoyos usados.

**Architecture:** La decisión de qué se guarda vive en `src/reading-log.js` (probada en Node). `src/app.js`, que no tiene pruebas, solo marca apoyos y llama al módulo. La pausa de la práctica lleva el id de la sesión y los apoyos de la unidad en curso.

**Tech Stack:** JavaScript ES5 sin dependencias, `node:test`, `bash build.sh`.

**Spec:** `docs/09-events-and-metrics.md`

## Global Constraints

- Nunca se guarda audio, transcripciones ni la hora del día. El id de sesión es aleatorio, sin marca de tiempo.
- El registro no cambia nada visible: estrellas, monedas, informe y desbloqueos siguen igual.
- Cada evento se guarda al ocurrir; pausar, salir con ✕ o cerrar la app no duplica.
- Si `ensureLog` devuelve `null` (registro de una versión posterior), la app funciona y no registra.
- Límite de 2000 eventos por perfil (`ReadingLog.prune`).
- Tras tocar `src/`, `bash build.sh` e incluir `index.html`. Repositorio público: sin datos familiares.
- Fuera de esta entrega: informe, anular sesiones y «¿Cómo sonó?» (2.4).

## Decisiones de este plan

- La práctica guarda la pausa **tras cada frase cerrada**, no solo al responder o salir. Consecuencia visible: si se cierra la app a media historia, aparece «seguir».
- Antes de cerrar la primera frase hay pausa solo si ya se oyó, se releyó o se modeló algo (cambiado tras la revisión).
- Oír una palabra del vocabulario no cuenta como `audio`; solo oír la frase o la sección.
- En el detector cuenta el primer toque.

## Review Focus

1. Oír la frase **después** de cerrarla: no marca apoyo en la siguiente. (Tarea 4)
2. Oír la frase, salir con ✕ y retomar: la frase sigue contando como apoyada. (Tareas 2 y 4)
3. Cerrar la app a media historia y volver: misma sesión, sin eventos repetidos. (Tarea 4)
4. Pausa guardada con la versión anterior (sin `logId`): abre una sesión nueva, con `first: false`. (Tarea 4)
5. Perfil con `log.v = 2`: se puede leer y responder; el registro queda intacto. (Tareas 1 y 3)

---

### Task 1: Operaciones de registro

**Files:**
- Modify: `src/reading-log.js`; Test: `tests/reading-log.test.js`

**Interfaces (Produces):**
- `newId(random) -> string` — 16 caracteres `[a-z0-9]`; `random` por defecto `Math.random`.
- `open(game, info) -> id | null` — `info = {id, story, lang, mode, day, asr}`; calcula `first` con `isNewStory` **antes** de crear la sesión; sin `info.id` genera uno.
- `record(game, id, unit) -> boolean` — `putUnit` en la sesión `id` y `prune(log, id)`; `false` sin registro o sin sesión.
- `finish(game, id) -> boolean` — `done = true`.
- `newTrack() -> {sup: [], n: 0, miss: []}`; `mark(track, name) -> void` (sin repetidos).
- `sentenceUnit(track, {sec, i, text, w, ms, heard}) -> unit` — `src` es `asr` si `heard`, si no `button`; `n = track.n`; `out` sale de `sentenceOutcome` con `modeled = track.miss.length > 0`.
- `questionUnit(track, {sec, i, type, text, ok, easy}) -> unit` — `ok` solo si es booleano; `easy` añade `"easy"` a `sup`.

- [ ] **Step 1: Pruebas**

```js
var OPEN = { story: "a", lang: "es", mode: "practice", day: "2026-1-5", asr: true };

test("newId: aleatorio y sin marca de tiempo", function () {
  assert.match(Log.newId(), /^[a-z0-9]{16}$/);
  assert.equal(Log.newId(function () { return 0; }), "aaaaaaaaaaaaaaaa");
});

test("open: first solo la primera vez; el mismo id retoma", function () {
  var g = {}, a = Log.open(g, OPEN);
  assert.equal(g.log.sessions[0].first, true);
  assert.equal(Log.open(g, Object.assign({ id: a }, OPEN)), a);
  assert.equal(g.log.sessions.length, 1);
  Log.open(g, OPEN);
  assert.equal(g.log.sessions[1].first, false);
});

test("record y finish; sin registro utilizable no hacen nada", function () {
  var g = {}, id = Log.open(g, OPEN);
  assert.equal(Log.record(g, id, { k: "r", sec: 0 }), true);
  assert.equal(Log.record(g, id, { k: "r", sec: 0 }), false);
  assert.equal(Log.finish(g, id), true);
  assert.equal(g.log.sessions[0].done, true);
  var newer = { log: { v: 2 } };
  assert.equal(Log.open(newer, OPEN), null);
  assert.equal(Log.record(newer, null, { k: "r", sec: 0 }), false);
  assert.deepEqual(newer.log, { v: 2 });
});

test("sentenceUnit distingue primer intento, relectura, modelado y botón", function () {
  var info = { sec: 0, i: 1, text: "El sol sale.", w: 3, ms: 800, heard: true };
  var t = Log.newTrack(); t.n = 1;
  assert.equal(Log.sentenceUnit(t, info).out, "first");
  t.n = 2; Log.mark(t, "audio"); Log.mark(t, "audio");
  var u = Log.sentenceUnit(t, info);
  assert.equal(u.out, "reread"); assert.equal(u.src, "asr"); assert.deepEqual(u.sup, ["audio"]);
  assert.equal(u.h, Log.hashText("El sol sale."));
  t.miss = ["sol"];
  assert.equal(Log.sentenceUnit(t, info).out, "modeled");
  var b = Log.sentenceUnit(Log.newTrack(), Object.assign({}, info, { heard: false }));
  assert.equal(b.src, "button"); assert.equal(b.out, "unknown");
});

test("questionUnit: predecir sin ok; texto fácil como apoyo", function () {
  var t = Log.newTrack(); Log.mark(t, "hint");
  var u = Log.questionUnit(t, { sec: 1, i: 0, type: "predict", text: "¿Qué pasará?", easy: true });
  assert.equal("ok" in u, false);
  assert.deepEqual(u.sup, ["hint", "easy"]);
  assert.deepEqual(t.sup, ["hint"]);
  assert.equal(Log.questionUnit(t, { sec: 1, i: 0, type: "quiz", text: "x", ok: false }).ok, false);
});
```

- [ ] **Step 2:** `node --test tests/reading-log.test.js` — FAIL: `Log.newId is not a function`.
- [ ] **Step 3:** Implementar. **Step 4:** misma orden — PASS.
- [ ] **Step 5:** commit `"Registro de lectura: operaciones para la app"`.

### Task 2: La pausa conserva sesión y apoyos

**Files:**
- Modify: `src/practice.js` (`snapshot`); Test: `tests/practice.test.js`

**Interfaces (Produces):** `snapshot(s)` añade `logId: s.logId || null` y `track`: copia independiente de `s.track`, o `null`.

- [ ] **Step 1: Prueba**

```js
test("snapshot: conserva la sesión del registro y los apoyos en curso", function () {
  var track = { sup: ["audio"], n: 1, miss: [] };
  var r = Practice.snapshot(sess({ logId: "abc", track: track }));
  assert.equal(r.logId, "abc");
  assert.deepEqual(r.track, track);
  track.sup.push("model");
  assert.deepEqual(r.track.sup, ["audio"]);
  assert.equal(Practice.snapshot(sess({})).track, null);
});
```

- [ ] **Step 2:** `node --test tests/practice.test.js` — FAIL en `r.logId`.
- [ ] **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** commit `"La pausa conserva la sesión del registro"`.

### Task 3: Registrar lectura silenciosa y preguntas

**Files:**
- Modify: `src/app.js`, `index.html` (generado)

**Interfaces:**
- Consumes: Tarea 1.
- Produces (en `app.js`): `session.logId`, `session.track`; `openLog(storyId, mode, id)` que llama a `ReadingLog.open(state, …)` con `day: todayKey()` y `asr: Recognizer.isSupported()`; `recordUnit(unit)` que llama a `ReadingLog.record(state, session.logId, unit)` y a `save()`.

Puntos de enganche:

| Dónde | Qué |
|---|---|
| `startSession` | `logId = openLog(storyId, "read")`, `track = newTrack()`, `sectionEasy = false` |
| `renderSection` | si `useEasy(sec)`, `mark(track, "easy")` |
| `case "speak"` | `mark(track, "audio")` |
| `case "toTasks"` | `recordUnit({k:"r", sec: si, sup: track.sup})`, `sectionEasy` = hubo `easy`, `track` nuevo |
| `<details>` de `textPeekHtml` y de la pista | atributo `data-sup="text"` / `"hint"`; un `document.addEventListener("toggle", …, true)` marca al abrir |
| `answer` | `recordUnit(questionUnit(...))` con `ok` ausente si la pregunta es abierta; luego `track` nuevo, **antes** de `keepPractice()` |
| `detectorTap` | registrar en el primer toque, `ok: dist === 0`; `track` nuevo al acertar |
| `finishSession` | `ReadingLog.finish(state, logId)` antes de su `save()` |

`text` de una pregunta es `loc(task.q)`.

- [ ] **Step 1: Comprobación en navegador, antes de implementar.** Con un perfil nuevo, leer `island-1` en modo silencioso pulsando «Escuchar» en la primera sección, abriendo «Volver al texto» en la primera pregunta y fallando las respuestas. Leer `state.log` por `window.LeseAbenteuer.state()`. Expected ahora: `log` es `undefined`.
- [ ] **Step 2:** Implementar los enganches.
- [ ] **Step 3:** Repetir. Expected: una sesión con `mode: "read"`, `done: true`, `first: true`; un `r` por sección (el primero con `sup: ["audio"]`); un `q` por pregunta (el primero con `sup: ["text"]`, «predecir» sin `ok`); sin errores de consola. Repetir con `state.log = {v: 2}`: la historia se termina y `log` no cambia.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` — todo PASS.
- [ ] **Step 5:** commit `"Registrar lectura silenciosa y preguntas"`.

### Task 4: Registrar la práctica en voz alta

**Files:**
- Modify: `src/app.js`, `index.html`, `docs/08-roadmap.md`

**Interfaces:**
- Consumes: Tareas 1 a 3.

| Dónde | Qué |
|---|---|
| `startPractice` | `logId = openLog(storyId, "practice", resume && resume.logId)`; `track = resume.track` si existe, si no `newTrack()` |
| `case "practice-hear"` | `mark(track, "audio")` solo si no `sentClosed` ni `modeling`; después `keepPractice()` |
| `onPracticeResult` | `track.n++` en todo resultado distinto de `again` |
| `startModeling` | `track.miss = words`, `mark(track, "model")`, `keepPractice()` |
| `completeSentence(heard)` | `recordUnit(sentenceUnit(...))` con `ms: session.sentMs` **antes** de `tallySentence`; `track` nuevo; al final `keepPractice()` |

- [ ] **Step 1: Comprobación en navegador, antes de implementar**, con `SpeechRecognition` simulado, sobre `desert-1`: (a) aceptar una frase a la primera; (b) oírla y aceptarla; (c) fallar dos veces y modelar; (d) avanzar con el botón; (e) oír una frase ya cerrada y aceptar la siguiente; (f) oír, salir con ✕, retomar y aceptar; (g) borrar el DOM y recargar el perfil sin ✕, y retomar; (h) retomar una pausa sin `logId`. Expected ahora: sin eventos `s`.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Repetir. Expected: (a) `out:"first"`, `sup: []`; (b) `sup:["audio"]`; (c) `out:"modeled"`, `miss` con palabras; (d) `src:"button"`, `out:"unknown"`; (e) la siguiente con `sup: []`; (f) `sup:["audio"]`; (g) una sola sesión y ninguna pareja `sec,i` repetida; (h) sesión nueva con `first:false`. Ningún evento contiene lo dicho al reconocedor.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` — todo PASS.
- [ ] **Step 5:** En `docs/08-roadmap.md`, pasar la 2.1 y la 2.2 a la tabla de hechas (#26, #27) y anotar la 2.3 en rama. Commit `"Registrar la práctica en voz alta (2.3)"`.
