# Práctica sin bloqueos (entrega 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la práctica en voz alta nunca obligue a repetir: la app sugiere, quien lee decide, y el registro distingue quién dio por buena cada frase.

**Architecture:** La lógica pura cambia en `src/reading-log.js` (cómo se cierra una frase y sus recuentos) y `src/practice.js` (qué hacer con un resultado). `src/app.js` pierde el modelado palabra por palabra y gana «Seguir», «✓ Estuvo bien» y el toque sobre palabras marcadas. El reconocedor no cambia (Vosk es la entrega 2).

**Tech Stack:** HTML/CSS/JS sin dependencias; `bash build.sh` genera `index.html`; `node --test tests/*.test.js`; comprobación en Chrome con `Recognizer.setFactory`.

**Spec:** `docs/superpowers/specs/2026-12-22-practica-sin-bloqueos-design.md` (§3, §4, §9).

## Global Constraints

- Sin dependencias, sin servicios nuevos, sin audio ni transcripciones guardadas, sin migrar almacenamiento. El registro sigue en `v: 1`.
- Recuentos, nunca porcentajes, umbrales ni consejos. Los textos dicen «la app la aceptó», nunca «se leyó bien».
- Haber oído la frase (`audio`) o una palabra (`model`) es «con apoyo».
- Terminar una historia desbloquea la siguiente; `fluentDone` existente se conserva.
- Textos nuevos en `es` y `en`.
- Repo público: ni código, pruebas, commits ni PR mencionan a la familia ni resultados de la prueba en la tableta.
- Reconstruir `index.html` tras tocar `src/`.

## Review Focus

- Cerrar la app tras una duda y retomar: «Seguir» y «✓» siguen visibles y la frase se registra como duda.
- Doble toque en «Seguir» o «✓»: un solo evento y no se salta una frase.
- «Seguir», «✓» o una palabra mientras el micrófono escucha: se cierra y ese resultado tardío no afecta a la frase siguiente.
- Una historia terminada solo con «Seguir»: desbloquea, la pantalla final no muestra errores ni `NaN`.
- Palabras marcadas: legibles en tema claro y oscuro y alcanzables con teclado.

---

### Task 1: Registro y «Lecturas» con los cuatro casos

**Files:**
- Modify: `src/reading-log.js` (`sentenceOutcome`, `sentenceUnit`, `metrics`; nuevo `askWord`)
- Modify: `src/app.js` (`completeSentence`, `sentenceLines`), `src/content.js`
- Modify: `docs/09-events-and-metrics.md` §4.2 y §5
- Test: `tests/reading-log.test.js`

**Interfaces:**
- Produces:
  - `sentenceOutcome(by: "app"|"adult"|"next", attempts: number) -> {src, out}`
  - `sentenceUnit(track, {sec, i, text, w, ms, by})` (sustituye a `heard`)
  - `askWord(track, word: string)`: añade a `track.miss` sin repetir y marca `model`
  - `metrics().sentences = {total, accepted: {alone, supported}, adult: {alone, supported}, doubt, undetermined, firstTry}`

- [ ] **Step 1: Escribir las pruebas que fallan**

Sustituyen a `sentenceOutcome` y `sentenceUnit distingue…`, y a la aserción `m.sentences` de `metrics: cuenta desde los eventos…`:

```js
test("sentenceOutcome: quién cerró la frase", function () {
  assert.deepEqual(Log.sentenceOutcome("app", 1), { src: "asr", out: "first" });
  assert.deepEqual(Log.sentenceOutcome("app", 2), { src: "asr", out: "reread" });
  assert.deepEqual(Log.sentenceOutcome("adult", 0), { src: "adult", out: "adult" });
  assert.deepEqual(Log.sentenceOutcome("next", 1), { src: "asr", out: "doubt" });
  assert.deepEqual(Log.sentenceOutcome("next", 0), { src: "button", out: "unknown" });
});

test("sentenceUnit y askWord: la palabra pedida cuenta como apoyo y no cambia el resultado", function () {
  var t = Log.newTrack(); t.n = 1;
  Log.askWord(t, "cofre"); Log.askWord(t, "cofre");
  var u = Log.sentenceUnit(t, { sec: 0, i: 1, text: "El sol sale.", w: 3, ms: 800, by: "app" });
  assert.equal(u.out, "first"); assert.equal(u.src, "asr");
  assert.deepEqual(u.sup, ["model"]); assert.deepEqual(u.miss, ["cofre"]);
  assert.equal(u.h, Log.hashText("El sol sale."));
});
```

En la prueba de métricas, añadir a los eventos actuales `f(5, "doubt", "asr", []); f(6, "adult", "adult", []); f(7, "adult", "adult", ["audio"]);` y afirmar:

```js
  assert.deepEqual(m.sentences, { total: 8, accepted: { alone: 2, supported: 1 },
    adult: { alone: 1, supported: 1 }, doubt: 2, undetermined: 1, firstTry: 1 });
```

(`doubt: 2` incluye el evento antiguo `modeled`.)

- [ ] **Step 2: Ver que fallan**

Run: `node --test tests/reading-log.test.js`
Expected: FAIL en esas tres pruebas.

- [ ] **Step 3: Implementar en `src/reading-log.js`**

`accepted` = `src "asr"` con `first`/`reread`; `adult` = `src "adult"`; `doubt` = `asr` con `doubt`/`modeled`; el resto `undetermined`. `firstTry` solo entre aceptadas sin apoyo con `first`.

- [ ] **Step 4: Ver que pasan**

Run: `node --test tests/reading-log.test.js`
Expected: PASS

- [ ] **Step 5: Adaptar `app.js` y los textos**

`completeSentence` pasa `by: heard && !session.track.miss.length ? "app" : "next"` (provisional hasta la Task 2). `sentenceLines` muestra, en este orden: `sentTotal` (total); `sentAccepted` y `sentAdult` como «sin apoyo N · con apoyo M» (con `withoutHelp`/`withHelp`); `sentDoubt`; `undetermined`; `firstTry` como `ofText(firstTry, accepted.alone)`.

| clave | es | en |
|---|---|---|
| `sentTotal` | Frases | Sentences |
| `sentAccepted` | La app las aceptó | The app accepted |
| `sentAdult` | Confirmadas por un adulto | Confirmed by an adult |
| `sentDoubt` | Con dudas sin revisar | Doubtful, not reviewed |
| `modeledWords` (cambia) | Palabras con ayuda | Words with help |

Añadir a `readingsNote`: «La app no sabe quién pulsa «✓ Estuvo bien».» / «The app can't tell who taps “✓ That was right”.» Quitar `aloneSentences`.

- [ ] **Step 6: Actualizar `docs/09`** §4.2 (tabla de `out`/`src` de la spec §4; `miss` = palabras pedidas; `modeled` solo en datos antiguos) y §5 (los cuatro recuentos en lugar de «Frases leídas sin apoyo» y «Continuidad»).

- [ ] **Step 7: Suite, build y commit**

Run: `bash build.sh && node --test tests/*.test.js`
Expected: 0 fallos.

```bash
git add src index.html tests docs/09-events-and-metrics.md
git commit -m "Registro: distinguir lo que aceptó la app, lo que confirmó un adulto y las dudas"
```

---

### Task 2: El flujo sin bloqueos

**Files:**
- Modify: `src/practice.js` (`decideNext`; quitar `needsAdultHelp`, `isFluent`)
- Modify: `src/app.js`, `src/content.js`, `src/styles.css`, `README.md`, `docs/08-roadmap.md`
- Test: `tests/practice.test.js`

**Interfaces:**
- Consumes: `sentenceUnit(..., {by})`, `askWord(track, word)`
- Produces: `Practice.decideNext(result) -> "accept"|"doubt"|"again"`

- [ ] **Step 1: Prueba que falla** (sustituye a `decideNext`; borrar las de `needsAdultHelp` e `isFluent`)

```js
test("decideNext: nunca obliga; acepta, duda o no oyó", function () {
  var good = Practice.alignReading("El sol.", "el sol"), bad = Practice.alignReading("El sol.", "el pan");
  assert.equal(Practice.decideNext(good), "accept");
  assert.equal(Practice.decideNext(bad), "doubt");
  assert.equal(Practice.decideNext(Practice.alignReading("El sol.", "")), "again");
});
```

Run: `node --test tests/practice.test.js` · Expected: FAIL en `decideNext`.

- [ ] **Step 2: Implementar `decideNext(result)`** y borrar `needsAdultHelp` e `isFluent` con sus exportaciones.

Run: `node --test tests/practice.test.js` · Expected: PASS

- [ ] **Step 3: Comprobar en Chrome que hoy falla (RED)**

Con una copia de `index.html`, sustituir el reconocedor y entrar en una práctica:

```js
var next = [];   // cada intento consume uno: {text} | {err} | {}
Recognizer.setFactory(function (o) { return { stop: function () {}, start: function () {
  var r = next.shift() || {}; setTimeout(function () {
    if (r.err) o.onError(r.err); if (r.text) o.onFinal(r.text); o.onEnd(); }, 30); } }; });
```

Dos intentos erróneos. Expected hoy: aparece el modelado palabra por palabra y no hay `#practice-go`.

- [ ] **Step 4: Cambiar el flujo en `src/app.js`**

- `renderPracticeSentence`: cada palabra es `<button type="button" class="pw" disabled>`. Botones nuevos `#practice-go` (`data-act="practice-go"`, «Seguir ➜») y `#practice-adult` (`data-act="practice-adult-next"`, «✓ Estuvo bien»), ocultos; visibles al renderizar si `session.track.n > 0`. Sin reconocedor: solo `#practice-go` con el texto `practiceAdultNext`.
- Al terminar cualquier intento sin aceptación (duda, silencio, `not-allowed`, error): mostrar ambos.
- Duda: marcar palabras, habilitar las dudosas (`data-act="practice-word"`), botón del micrófono con `practiceAgain`, `keepPractice()`. `session.rereads++` desde el segundo intento con resultado. Un silencio posterior conserva las marcas.
- `practice-word`: `hearAloud(palabra)`, `ReadingLog.askWord(session.track, Practice.cleanWord(palabra))`, `keepPractice()`.
- `completeSentence(by)`: no hace nada si `session.sentClosed`; `heard = by !== "next" || track.n > 0` para `tallySentence`; suma `track.miss` a `session.helped`.
- `practice-go`: `cancelListening()`, `completeSentence("next")` y, con reconocedor, `practiceNext()` (sin reconocedor se queda en «Siguiente», como hoy).
- `practice-adult-next`: `cancelListening()`, `completeSentence("adult")`; felicita y muestra «Siguiente».
- Borrar `startModeling`, `renderPracticeModel`, `onModelResult`, `modelAdvance`, `session.modeling`, `session.misses`, `session.attempt`.
- `finishPracticeBookkeeping`: añadir siempre la historia a `fluentDone` (sin repetir).

Textos (`es` / `en`): `practiceDoubt` (sustituye a `practiceReread`) «Mira las palabras marcadas. Tócalas para oírlas, lee otra vez o sigue.» / «Look at the marked words. Tap to hear them, read again or move on.»; `practiceAgain` «🎤 Otra vez» / «🎤 Again»; `practiceGo` «Seguir ➜» / «Move on ➜»; `practiceAdultOk` «✓ Estuvo bien» / «✓ That was right»; `practiceLocked` «Termina una historia para abrir la siguiente» / «Finish a story to open the next one»; borrar `practiceModel`.

CSS: `.practice-sentence button.pw` hereda fuente y color, sin borde ni fondo, también deshabilitado; `.doubt` conserva su fondo y muestra foco visible.

- [ ] **Step 5: Comprobar en Chrome (GREEN)**

Con `bash build.sh`, el reconocedor falso y un perfil de prueba. Expected:

| Caso | Resultado |
|---|---|
| Antes de intentar | `#practice-go` y `#practice-adult` ocultos |
| Dos intentos erróneos | sin modelado; ambos botones y «Otra vez»; palabras dudosas habilitadas |
| `{}`, `{err:"not-allowed"}`, `{err:"network"}` | ambos botones; «Seguir» guarda `button`/`unknown` |
| Duda + tocar palabra + «Seguir» | un evento `asr`/`doubt`, `miss` con esa palabra, `sup ["model"]`, avanza una frase |
| «✓» con doble toque | un evento `adult`; una sola frase |
| Duda, recargar, retomar | botones visibles; «Seguir» guarda `doubt` |
| «Seguir» con micrófono abierto | el resultado tardío no cambia la frase siguiente |
| Historia entera con «Seguir» | en `fluentDone`; pantalla final sin `NaN` |
| `Recognizer` no soportado | «Ya la leímos» → «Siguiente», como hoy |
| Temas claro y oscuro, tabulador | palabras legibles y enfocables; consola sin errores |

- [ ] **Step 6: Documentar**

`README.md`, apartado de la práctica: la app sugiere y no obliga; terminar desbloquea. `docs/08-roadmap.md`: entrega 1 del diseño en rama, sin publicar.

- [ ] **Step 7: Suite y commit**

Run: `bash build.sh && node --test tests/*.test.js` · Expected: 0 fallos.

```bash
git add src index.html tests README.md docs/08-roadmap.md
git commit -m "Práctica sin bloqueos: la app sugiere y quien lee decide"
```
