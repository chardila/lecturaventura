# Registro de eventos de lectura (entrega 2.2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un módulo puro que guarde eventos de lectura, los limite y calcule las métricas desde ellos.

**Architecture:** `src/reading-log.js` (patrón de `src/practice.js`: objeto global y `module.exports`, sin DOM) opera sobre `game.log`. La app no registra nada todavía; eso es la 2.3.

**Tech Stack:** JavaScript sin dependencias, `node:test`, `bash build.sh`.

**Spec:** `docs/09-events-and-metrics.md`

## Global Constraints

- `game.log = { v: 1, sessions: [] }`; aditivo: no se tocan `stats`, `history` ni `practice`, y `Profiles.defaultGame()` no cambia.
- Límite: **2000 eventos por perfil**; se borran sesiones completas, las más antiguas primero.
- Ningún evento guarda audio, transcripciones ni la hora del día.
- Sin observaciones no hay porcentaje: el módulo devuelve recuentos, nunca proporciones.
- ES5 como el resto de `src/`. Tras tocar `src/`, `bash build.sh` e incluir `index.html`.
- El repositorio es público: ejemplos y pruebas sin datos familiares.

## Review Focus

1. `game.log` mal formado (sin `sessions`, sesiones o unidades que no son objetos): nada lanza y lo válido se conserva. (Tareas 1 y 4)
2. `game.log` de una versión posterior (`v: 2`): no se modifica ni se borra. (Tarea 1)
3. Almacenamiento: 2000 eventos no deben pasar de 400 KB. (Tarea 3)
4. La sesión en curso es la más antigua (pausa retomada) y toca recortar: no se borra. (Tarea 3)
5. Historia ya leída antes de existir el registro: no cuenta como texto nuevo. (Tarea 1)

---

### Task 1: Estructura, sesiones y texto nuevo

**Files:**
- Create: `src/reading-log.js`, `tests/reading-log.test.js`

**Interfaces (Produces):**
- `ensureLog(game) -> log | null` — crea `game.log` si falta o no es válido, descartando solo las entradas que no sean sesiones; `null` si `log.v > 1`.
- `startSession(log, info) -> session` — `info = {id, story, lang, mode, day, first, asr}`; si ya existe `info.id`, devuelve la existente. La sesión nueva añade `done: false, void: false, rating: null, units: []`.
- `isNewStory(game, storyId) -> boolean` — falso si aparece en `game.log`, `game.finished`, `game.practice.sessions`, `game.practice.resumes` o `game.practice.resume`.
- `hashText(text) -> string` — FNV-1a de 32 bits en 8 hexadecimales, tras recortar y unificar espacios.

- [ ] **Step 1: Escribir las pruebas que fallan**

```js
var test = require("node:test");
var assert = require("node:assert/strict");
var Log = require("../src/reading-log.js");

var INFO = { id: "s1", story: "a", lang: "es", mode: "practice", day: "2026-1-5", first: true, asr: true };

test("ensureLog crea el registro y repara solo lo inservible", function () {
  var g = {};
  assert.deepEqual(Log.ensureLog(g), { v: 1, sessions: [] });
  var bad = { log: { v: 1, sessions: [null, 7, { id: "x", units: [] }, { id: "y" }] } };
  assert.deepEqual(Log.ensureLog(bad).sessions.map(function (s) { return s.id; }), ["x"]);
  assert.deepEqual(Log.ensureLog({ log: "roto" }), { v: 1, sessions: [] });
});

test("ensureLog no toca un registro de una versión posterior", function () {
  var g = { log: { v: 2, otra: 1 } };
  assert.equal(Log.ensureLog(g), null);
  assert.deepEqual(g.log, { v: 2, otra: 1 });
});

test("startSession: el mismo id retoma la sesión", function () {
  var log = Log.ensureLog({});
  var a = Log.startSession(log, INFO);
  assert.deepEqual(a, Object.assign({}, INFO, { done: false, void: false, rating: null, units: [] }));
  assert.equal(Log.startSession(log, INFO), a);
  assert.equal(log.sessions.length, 1);
});

test("isNewStory tiene en cuenta lo leído antes del registro", function () {
  assert.equal(Log.isNewStory({}, "a"), true);
  assert.equal(Log.isNewStory({ finished: { a: true } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { sessions: [{ storyId: "a" }] } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { resumes: { a: {} } } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { resume: { storyId: "a" } } }, "a"), false);
  var g = {}; Log.startSession(Log.ensureLog(g), INFO);
  assert.equal(Log.isNewStory(g, "a"), false);
});

test("hashText: estable ante espacios y distinta si cambia el texto", function () {
  assert.match(Log.hashText("El sol sale."), /^[0-9a-f]{8}$/);
  assert.equal(Log.hashText("  El sol   sale. "), Log.hashText("El sol sale."));
  assert.notEqual(Log.hashText("El sol sale."), Log.hashText("El sol sale!"));
});
```

- [ ] **Step 2:** `node --test tests/reading-log.test.js` — FAIL: `Cannot find module '../src/reading-log.js'`.
- [ ] **Step 3:** Implementar en `src/reading-log.js` como `var ReadingLog = (function () {...})();` con `module.exports` condicional.
- [ ] **Step 4:** Misma orden — PASS.
- [ ] **Step 5:** `git add src/reading-log.js tests/reading-log.test.js && git commit -m "Registro de lectura: estructura y sesiones"`

### Task 2: Eventos

**Files:**
- Modify: `src/reading-log.js`; Test: `tests/reading-log.test.js`

**Interfaces (Produces):**
- `sentenceOutcome({src, attempts, modeled}) -> "first" | "reread" | "modeled" | "unknown"` — `modeled` gana; si no, `src === "button"` es `unknown`; si no, `attempts <= 1` es `first`.
- `putUnit(session, unit) -> boolean` — copia solo los campos permitidos y añade; `false` si el tipo `k` no existe o ya hay uno con el mismo `k`, `sec` e `i` (gana el primero).
  - `k:"s"`: `sec, i, h, w, n, out, src, sup, miss, ms`; `sup` ⊂ `audio, model`.
  - `k:"q"`: `sec, i, h, type, level, ok, sup`; `sup` ⊂ `text, hint, easy`; `level` ⊂ `literal, inferential`.
  - `k:"r"`: `sec, sup`; `sup` ⊂ `audio, easy`.
  - Un campo ausente no se escribe; `sup` siempre es una lista.

- [ ] **Step 1: Pruebas**

```js
function session() { return Log.startSession(Log.ensureLog({}), INFO); }

test("sentenceOutcome", function () {
  assert.equal(Log.sentenceOutcome({ src: "asr", attempts: 1 }), "first");
  assert.equal(Log.sentenceOutcome({ src: "asr", attempts: 2 }), "reread");
  assert.equal(Log.sentenceOutcome({ src: "asr", attempts: 2, modeled: true }), "modeled");
  assert.equal(Log.sentenceOutcome({ src: "button", attempts: 0 }), "unknown");
});

test("putUnit guarda solo lo permitido: nada de transcripciones ni horas", function () {
  var s = session();
  assert.equal(Log.putUnit(s, { k: "s", sec: 0, i: 0, h: "0", w: 4, n: 1, out: "first", src: "asr",
    sup: ["audio", "otra"], miss: [], ms: 900, heard: "lo dicho", at: 123 }), true);
  assert.deepEqual(s.units[0], { k: "s", sec: 0, i: 0, h: "0", w: 4, n: 1, out: "first", src: "asr",
    sup: ["audio"], miss: [], ms: 900 });
});

test("putUnit no duplica y rechaza tipos desconocidos", function () {
  var s = session();
  Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: false });
  assert.equal(Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true }), false);
  assert.equal(Log.putUnit(s, { k: "r", sec: 0 }), true);
  assert.equal(Log.putUnit(s, { k: "r", sec: 0 }), false);
  assert.equal(Log.putUnit(s, { k: "z", sec: 0 }), false);
  assert.deepEqual(s.units, [{ k: "q", sec: 0, i: 0, type: "quiz", ok: false, sup: [] }, { k: "r", sec: 0, sup: [] }]);
});
```

- [ ] **Step 2:** `node --test tests/reading-log.test.js` — FAIL: `Log.sentenceOutcome is not a function`.
- [ ] **Step 3:** Implementar ambas funciones.
- [ ] **Step 4:** PASS. **Step 5:** commit `"Registro de lectura: eventos"`.

### Task 3: Límite, anulación y observación del adulto

**Files:**
- Modify: `src/reading-log.js`; Test: `tests/reading-log.test.js`

**Interfaces (Produces):**
- `MAX_UNITS = 2000`
- `prune(log, keepId, max) -> void` — `max` por defecto `MAX_UNITS`. Primero quita las sesiones sin eventos; después, las más antiguas enteras hasta que el total sea `<= max`. Nunca quita `keepId` ni la última.
- `setVoid(log, id, value) -> boolean`
- `setRating(log, id, rating) -> boolean` — `"words" | "groups" | "expressive" | null`; `false` con otro valor, id inexistente o sesión `read`.

- [ ] **Step 1: Pruebas**

```js
function filled(ids, n) {
  var log = Log.ensureLog({});
  ids.forEach(function (id) {
    var s = Log.startSession(log, Object.assign({}, INFO, { id: id }));
    for (var i = 0; i < n; i++) Log.putUnit(s, { k: "q", sec: 0, i: i, type: "quiz", ok: true });
  });
  return log;
}
var ids = function (log) { return log.sessions.map(function (s) { return s.id; }); };

test("prune borra sesiones enteras, las más antiguas primero", function () {
  var log = filled(["a", "b", "c"], 4);
  Log.prune(log, null, 9);
  assert.deepEqual(ids(log), ["b", "c"]);
  assert.equal(log.sessions[0].units.length, 4);
});

test("prune conserva la sesión en curso aunque sea la más antigua", function () {
  var log = filled(["a", "b", "c"], 4);
  Log.prune(log, "a", 9);
  assert.deepEqual(ids(log), ["a", "c"]);
});

test("prune quita las sesiones vacías salvo la última y la en curso", function () {
  var log = filled(["a", "b", "c", "d"], 0);
  Log.prune(log, "b");
  assert.deepEqual(ids(log), ["b", "d"]);
});

test("el límite de eventos cabe en 400 KB", function () {
  assert.equal(Log.MAX_UNITS, 2000);
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  for (var i = 0; i < Log.MAX_UNITS; i++)
    Log.putUnit(s, { k: "s", sec: 3, i: i, h: "a1b2c3d4", w: 14, n: 2, out: "modeled", src: "asr",
      sup: ["audio", "model"], miss: ["mariposa", "cofre"], ms: 54000 });
  assert.ok(JSON.stringify(log).length < 400 * 1024);
});

test("setVoid y setRating", function () {
  var log = filled(["a"], 1);
  assert.equal(Log.setVoid(log, "a", true), true);
  assert.equal(log.sessions[0].void, true);
  assert.equal(Log.setRating(log, "a", "groups"), true);
  assert.equal(Log.setRating(log, "a", "rápido"), false);
  assert.equal(Log.setRating(log, "zz", "words"), false);
  Log.startSession(log, Object.assign({}, INFO, { id: "r", mode: "read" }));
  assert.equal(Log.setRating(log, "r", "words"), false);
});
```

- [ ] **Step 2:** FAIL: `Log.prune is not a function`. **Step 3:** implementar. **Step 4:** PASS. **Step 5:** commit `"Registro de lectura: límite, anulación y observación"`.

### Task 4: Métricas e integración

**Files:**
- Modify: `src/reading-log.js`; `build.sh` (añadir `cat src/reading-log.js` tras `cat src/calendar.js`); `src/app.js` (`taskCategory` devuelve `ReadingLog.skillOf(type)`); `index.html` (generado); `docs/08-roadmap.md`
- Test: `tests/reading-log.test.js`, `tests/profiles.test.js`

**Interfaces (Produces):**
- `skillOf(type) -> "comprehension" | "spelling" | "vocab"` — misma clasificación que hoy tiene `taskCategory`.
- `metrics(log, {onlyFirst}) -> { sentences: {total, observed, undetermined, independent, firstTry}, miss: {palabra: veces}, questions: {comprehension, spelling, vocab}, ratings: [{id, day, rating}] }`, donde cada habilidad es `{alone: {ok, n}, supported: {ok, n}}`.
  - Excluye sesiones `void`; con `onlyFirst`, solo `first === true`.
  - `observed`: `src === "asr"`. `independent`: observada, `out` `first` o `reread`, `sup` vacío. `firstTry`: independiente con `out` `first`.
  - Preguntas: solo las que tienen `ok`; `alone` si `sup` está vacío.

- [ ] **Step 1: Pruebas** (en `tests/reading-log.test.js`)

```js
test("metrics: cuenta desde los eventos, con lo no determinado aparte", function () {
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  var f = function (i, out, src, sup, miss) {
    Log.putUnit(s, { k: "s", sec: 0, i: i, out: out, src: src, sup: sup, miss: miss });
  };
  f(0, "first", "asr", []); f(1, "reread", "asr", []); f(2, "first", "asr", ["audio"]);
  f(3, "modeled", "asr", ["model"], ["cofre"]); f(4, "unknown", "button", []);
  Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true });
  Log.putUnit(s, { k: "q", sec: 0, i: 1, type: "vocab", ok: false, sup: ["text"] });
  Log.putUnit(s, { k: "q", sec: 0, i: 2, type: "predict" });
  Log.setRating(log, "s1", "groups");
  var m = Log.metrics(log);
  assert.deepEqual(m.sentences, { total: 5, observed: 4, undetermined: 1, independent: 2, firstTry: 1 });
  assert.deepEqual(m.miss, { cofre: 1 });
  assert.deepEqual(m.questions.comprehension, { alone: { ok: 1, n: 1 }, supported: { ok: 0, n: 0 } });
  assert.deepEqual(m.questions.vocab, { alone: { ok: 0, n: 0 }, supported: { ok: 0, n: 1 } });
  assert.deepEqual(m.ratings, [{ id: "s1", day: "2026-1-5", rating: "groups" }]);
});

test("metrics: excluye anuladas, filtra textos nuevos y no falla con datos raros", function () {
  var log = filled(["a", "b"], 1);
  Log.setVoid(log, "a", true);
  log.sessions[1].first = false;
  log.sessions[1].units.push(null, { k: "q" });
  assert.equal(Log.metrics(log).questions.comprehension.alone.n, 1);
  assert.equal(Log.metrics(log, { onlyFirst: true }).questions.comprehension.alone.n, 0);
  assert.equal(Log.metrics(null).sentences.total, 0);
});

test("skillOf", function () {
  assert.equal(Log.skillOf("spellfix"), "spelling");
  assert.equal(Log.skillOf("wordimage"), "vocab");
  assert.equal(Log.skillOf("detector"), "comprehension");
});
```

- [ ] **Step 2: Pruebas de compatibilidad** (en `tests/profiles.test.js`; pasan desde el principio y fijan lo que no debe romperse)

```js
test("el registro de lectura sobrevive a guardar, exportar e importar, y se borra al reiniciar", function () {
  var s = twoProfiles(), p = s.profiles[0];
  p.game.log = { v: 1, sessions: [{ id: "x", units: [{ k: "r", sec: 0, sup: [] }] }] };
  var st = Profiles.toState(p); Profiles.applyState(p, st);
  assert.deepEqual(Profiles.importData(Profiles.exportData(s)).store.profiles[0].game.log, p.game.log);
  Profiles.resetProgress(s, p.id);
  assert.equal(p.game.log, undefined);
});
```

- [ ] **Step 3:** `node --test tests/*.test.js` — FAIL solo en las pruebas de `metrics` y `skillOf`.
- [ ] **Step 4:** Implementar; conectar `build.sh` y `taskCategory`.
- [ ] **Step 5:** `bash build.sh && node --test tests/*.test.js` — todo PASS. Abrir `index.html`, leer una historia hasta el resultado: sin errores de consola y el informe cuenta las respuestas como antes.
- [ ] **Step 6:** En `docs/08-roadmap.md`, anotar la 2.2 en rama. Commit `"Registro de lectura: métricas (2.2)"`.
