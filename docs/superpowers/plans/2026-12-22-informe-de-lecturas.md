# Informe de lecturas (entrega 2.4) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el adulto vea por semanas lo que registra la app, revise cada sesión, la anule y anote cómo sonó.

**Architecture:** Lo que se cuenta y cómo se agrupa vive en `src/reading-log.js` (probado en Node). `src/app.js` pinta una hoja nueva, «Lecturas», accesible desde la zona de padres.

**Tech Stack:** JavaScript ES5 sin dependencias, `node:test`, `bash build.sh`.

**Spec:** `docs/09-events-and-metrics.md` (§5 y §6)

## Global Constraints

- Recuentos («4 de 6») y cuánto quedó sin determinar. Sin observaciones, «sin datos»; nunca 0 %.
- Sin porcentajes, barras, flechas, umbrales, niveles, puntuación global ni comparación entre perfiles.
- No se usa la palabra «precisión». El informe dice que el reconocimiento de voz no está validado.
- Las sesiones anuladas no cuentan, pero siguen visibles para restaurarlas.
- La observación del adulto no se convierte en número ni se suma.
- Textos en `es` y `en` (`src/content.js`). Todo dato guardado se pinta con `esc`.
- Tras tocar `src/`, `bash build.sh` e incluir `index.html`. Repositorio público: sin datos familiares.

## Decisiones de este plan

- «Tendencia» son las **4 últimas semanas con lecturas**, una fila por semana.
- Los idiomas van en bloques separados.
- Se anula **la sesión entera**, como dice la spec; no frase por frase.
- Se listan las 20 sesiones más recientes.
- **Se quita el «consejo» del informe actual** (`focusTip`): usa un umbral del 80 % sin validar.

## Review Focus

1. Registro vacío, o con todo anulado: «sin datos», sin ceros que parezcan resultados. (Tareas 1 y 2)
2. Sesión avanzada solo con el botón: nada independiente y «N sin determinar». (Tarea 2)
3. Anular o anotar: se guarda en ese perfil y no en otro, y la hoja no salta al principio. (Tarea 3)
4. Historia que ya no existe en el contenido: se muestra su id, sin errores. (Tarea 2)
5. `log.v = 2`: el informe dice que no puede leerlo y no lo modifica. (Tarea 2)

---

### Task 1: Agrupar y resumir

**Files:**
- Modify: `src/calendar.js`, `src/reading-log.js`; Test: `tests/calendar.test.js`, `tests/reading-log.test.js`

**Interfaces (Produces):**
- `Calendar.weekStart(dayKey) -> string | null` — lunes de esa semana, en el formato de `dayKey`.
- `ReadingLog.metrics(log, {onlyFirst, lang})` — `lang` filtra por sesión.
- `ReadingLog.summary(session) -> {id, story, lang, day, mode, done, void, rating, metrics}` — `metrics` de esa sesión, **aunque esté anulada**.
- `ReadingLog.report(log, weekOf) -> [{lang, weeks: [{week, all, first}], sessions: [summary]}]` — ignora sesiones sin eventos; idioma con lectura más reciente primero; `weeks` (máx. 4, reciente primero) solo cuenta sesiones no anuladas; `all` y `first` son resultados de `metrics` (todo y solo textos nuevos); `sessions` (máx. 20, reciente primero) incluye las anuladas.

- [ ] **Step 1: Pruebas**

```js
// tests/calendar.test.js
test("weekStart: el lunes de cada día, también al cambiar de año", function () {
  assert.equal(Calendar.weekStart("2026-12-22"), "2026-12-21");
  assert.equal(Calendar.weekStart("2026-12-27"), "2026-12-21");
  assert.equal(Calendar.weekStart("2027-1-1"), "2026-12-28");
  assert.equal(Calendar.weekStart("basura"), null);
});

// tests/reading-log.test.js
var Calendar = require("../src/calendar.js");

function logWith(list) {
  var log = Log.ensureLog({});
  list.forEach(function (x, n) {
    var s = Log.startSession(log, Object.assign({}, INFO, { id: "n" + n }, x));
    if (!x.empty) Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true });
    if (x.voided) Log.setVoid(log, s.id, true);
  });
  return log;
}

test("report: semanas y sesiones, lo reciente primero, sin contar anuladas ni vacías", function () {
  var r = Log.report(logWith([
    { day: "2026-11-2" }, { day: "2026-11-9" }, { day: "2026-11-16" }, { day: "2026-11-23" },
    { day: "2026-12-21", first: false }, { day: "2026-12-22", voided: true }, { day: "2026-12-22", empty: true }
  ]), Calendar.weekStart);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].weeks.map(function (w) { return w.week; }), ["2026-12-21", "2026-11-23", "2026-11-16", "2026-11-9"]);
  assert.equal(r[0].weeks[0].all.questions.comprehension.alone.n, 1);
  assert.equal(r[0].weeks[0].first.questions.comprehension.alone.n, 0);
  assert.deepEqual(r[0].sessions.map(function (s) { return s.id; }).slice(0, 2), ["n5", "n4"]);
  assert.equal(r[0].sessions[0].void, true);
  assert.equal(r[0].sessions[0].metrics.questions.comprehension.alone.n, 1);
});

test("report: separa idiomas y tolera registros vacíos o ajenos", function () {
  var r = Log.report(logWith([{ day: "2026-12-1", lang: "es" }, { day: "2026-12-2", lang: "en" }]), Calendar.weekStart);
  assert.deepEqual(r.map(function (x) { return x.lang; }), ["en", "es"]);
  assert.equal(r[0].weeks[0].all.questions.comprehension.alone.n, 1);
  assert.deepEqual(Log.report({ v: 1, sessions: [] }, Calendar.weekStart), []);
  assert.deepEqual(Log.report(null, Calendar.weekStart), []);
});
```

- [ ] **Step 2:** `node --test tests/calendar.test.js tests/reading-log.test.js` — FAIL: `Calendar.weekStart` y `Log.report is not a function`.
- [ ] **Step 3:** Implementar. Las fechas (`2026-1-5`) se ordenan con `Calendar.daysBetween` o rellenando con ceros, nunca como texto tal cual.
- [ ] **Step 4:** PASS. **Step 5:** commit `"Informe de lecturas: agrupar y resumir"`.

### Task 2: La hoja «Lecturas»

**Files:**
- Modify: `src/app.js`, `src/content.js`, `src/styles.css`, `index.html`

**Interfaces:**
- Consumes: Tarea 1.
- Produces: `readingSheet(profileId)`; botón `data-act="parents-readings" data-id` junto a «Ver informe» en `renderParentsHome`, atendido en `parentAction`.

Contenido, por idioma (el nombre del idioma solo si hay más de uno):

| Bloque | Contenido |
|---|---|
| Aviso | «Son observaciones, no una evaluación. El reconocimiento de voz no está validado.» |
| Cada semana | «Frases sin apoyo: X de Y» · «A la primera: X de Y» · «Sin determinar: N» (si N > 0) |
| | Por habilidad: «sin ayuda X de Y · con ayuda X de Y» |
| | Palabras que necesitaron modelo, sin contar veces por persona ni comparar |
| | «En textos nuevos»: las mismas líneas con `first` |
| Sesiones | fecha, título (o id), «en voz alta» o «silenciosa», frases y preguntas, marca «anulada» |

Con `Y = 0` la línea dice «sin datos». Sin sesiones: «Todavía no hay lecturas registradas.» Con `ensureLog` igual a `null`: «Estos datos son de una versión más nueva de la app.»

- [ ] **Step 1: Comprobación en navegador, antes de implementar.** Perfil con un `game.log` de ejemplo: dos semanas, dos idiomas, una sesión anulada, una solo con botón, una de una historia inexistente. Expected ahora: no existe el botón «Lecturas».
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Repetir. Expected: la tabla anterior; la sesión del botón con «sin datos» y «sin determinar»; el id de la historia inexistente; con `log.v = 2`, el aviso y `log` intacto; el texto de la hoja no contiene `%` ni «precisión»; sin errores de consola.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` — PASS. Commit `"Informe de lecturas: hoja en la zona de padres"`.

### Task 3: Anular y anotar

**Files:**
- Modify: `src/app.js`, `src/content.js`, `index.html`

**Interfaces:**
- Consumes: `ReadingLog.setVoid`, `ReadingLog.setRating`, `readingSheet(profileId)`.
- Produces: acciones `reading-void` y `reading-rate` (`data-id` perfil, `data-session`, `data-value`), válidas solo con `parentUnlocked`; escriben en `profile.game.log` y llaman a `persistStore()`.

- En cada sesión: «Anular» / «Restaurar».
- Solo en voz alta: «¿Cómo sonó?» con «Palabra por palabra», «En grupos de palabras», «Con expresión»; la elegida lleva `aria-pressed="true"`; volver a pulsarla la borra.
- Al repintar se conservan `sheet.scrollTop` y el foco en el botón pulsado.
- En cada semana, las observaciones se listan con su fecha, sin contarlas.

- [ ] **Step 1: Comprobación en navegador, antes de implementar**, con dos perfiles. Expected ahora: no hay botones.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Repetir. Expected: anular quita la sesión de las cifras de su semana y restaurar la devuelve; la observación aparece y desaparece; todo sigue tras recargar desde `localStorage`; el otro perfil no cambia; `scrollTop` y foco se mantienen.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` — PASS. Commit `"Informe de lecturas: anular y anotar"`.

### Task 4: Retirar el consejo y documentar

**Files:**
- Modify: `src/app.js` (`parentSheet`), `src/content.js` (`focusTip`, `focusGreat`, `focusReading`, `focusSpelling`, `focusVocab`), `README.md`, `docs/08-roadmap.md`, `index.html`

- [ ] **Step 1:** Quitar el bloque del consejo y sus textos. Comprobar con `grep -n "focus[TGRSV]" src/` que no queda ninguno.
- [ ] **Step 2:** En `README.md`, describir «Lecturas» (qué muestra, anular, observación). En el roadmap, anotar la 2.4 en rama.
- [ ] **Step 3:** `bash build.sh && node --test tests/*.test.js` — PASS; el informe anterior abre sin consejo y sin errores.
- [ ] **Step 4:** Commit `"Informe sin consejos basados en umbrales (2.4)"`.
