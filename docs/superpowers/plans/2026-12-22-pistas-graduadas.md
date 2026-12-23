# Pistas graduadas para palabras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En la práctica en voz alta, el primer toque en una palabra marcada la muestra en sílabas y el segundo la dice.

**Architecture:** La decisión y el texto en sílabas son funciones puras en `src/practice.js`; `src/reading-log.js` guarda qué palabras se oyeron; `src/app.js` solo pinta.

**Tech Stack:** JS sin dependencias; `node --test`; `bash build.sh`.

**Spec:** `docs/superpowers/specs/2026-12-22-pistas-graduadas-design.md`

## Global Constraints

- Primer toque: sílabas, sin sonido. Segundo y siguientes: suena. Monosílaba: suena al primero.
- Las sílabas conservan mayúsculas y signos; el nombre accesible del botón es la palabra entera.
- El toque silencioso no cierra el micrófono; el que suena sí.
- Toda ayuda añade la palabra a `miss`; las oídas además a `said`. `sup`: `syl` (vio sílabas), `model` (oyó una palabra). Versión del registro: 1.
- Evento sin `said`: todas sus `miss` cuentan como oídas.
- Mensaje exacto: «Léela por partes. Tócala otra vez para oírla.» (solo `es`).
- Sin cambios en «Oír la frase», en el repaso ni en la lectura de cuentos.
- Tras tocar `src/`: `bash build.sh` y subir `index.html`. Repositorio público: sin datos familiares.

## Review Focus

- Palabra con mayúscula y signos («¡Astronauta!»): las sílabas no los pierden. (Tarea 1)
- Práctica pausada con la versión anterior (`track` sin `said`): lo ya pedido sigue contando como oído. (Tarea 1)
- Toque silencioso mientras el micrófono escucha: sigue escuchando y «Te escucho…» no se borra. (Tarea 2)
- Releer tras ver las sílabas: la palabra vuelve entera y el siguiente toque la dice. (Tarea 2)
- La misma palabra dos veces en una frase: la segunda suena al primer toque, porque ya se vio. (Tarea 1)

---

### Task 1: Sílabas y registro

**Files:** Modify `src/practice.js`, `src/reading-log.js`. Test `tests/practice.test.js`, `tests/reading-log.test.js`.

**Interfaces — Produces:**
- `Practice.syllableText(token) -> string | null`: el token con «·» entre sílabas, o `null` si es monosílaba o no es una sola palabra de letras.
- `Practice.hintStep(token, shown, asked) -> "syllables" | "say"`: `"say"` si `shown`, si `asked` o si `syllableText` es `null`.
- `ReadingLog.seeSyllables(track, word)`; `ReadingLog.askWord(track, word)` (oída); `newTrack()` incluye `said: []`.
- `metrics(log).heard`: `{ palabra: veces }`; `metrics(log).miss` sigue incluyendo todas las pedidas.

- [ ] **Step 1: Tests**
  - `syllableText("¡Astronauta!") === "¡As·tro·nau·ta!"`; `syllableText("tranquilo.") === "tran·qui·lo."`
  - `syllableText` es `null` para `"sol,"`, `"hay"`, `"tic-tac"`, `"3"`, `""`
  - `hintStep("Karim", false, false) === "syllables"`; `("Karim", true, false)`, `("Karim", false, true)` y `("sol", false, false)` → `"say"`
  - `seeSyllables(t,"cofre")` → `miss ["cofre"]`, `said []`, `sup ["syl"]`; luego `askWord(t,"cofre")` → `miss ["cofre"]`, `said ["cofre"]`, `sup ["syl","model"]`
  - `track` antiguo `{sup:["model"],n:1,miss:["mar"]}`: `sentenceUnit` da `said ["mar"]`; tras `seeSyllables(t,"cofre")`, `said ["mar"]` y `miss ["mar","cofre"]`
  - `putUnit` conserva `said` y `syl`; una frase aceptada con `sup ["syl"]` cuenta en `accepted.supported`
  - `metrics`: evento `{miss:["a","b"], said:["b"]}` → `miss {a:1,b:1}`, `heard {b:1}`; evento sin `said` `{miss:["c"]}` → `heard {c:1}`
- [ ] **Step 2:** `node --test tests/practice.test.js tests/reading-log.test.js` → FAIL (funciones no definidas)
- [ ] **Step 3:** Implementar. `syllableText` separa con `/^([^\p{L}]*)(\p{L}+)([^\p{L}]*)$/u` y corta el original según las longitudes de `syllabify`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → todo pasa
- [ ] **Step 5:** Commit `Sílabas de una palabra y registro de cuáles se oyeron`

### Task 2: Los dos toques, «Lecturas» y documentos

**Files:** Modify `src/app.js`, `src/content.js`, `src/styles.css`, `docs/09-events-and-metrics.md`, `docs/08-roadmap.md`, `README.md`.

**Interfaces — Consumes:** lo de la Tarea 1.

- [ ] **Step 1: Comprobar el fallo** en Chrome con reconocedor falso: hoy el primer toque llama a `speechSynthesis`/audio y el botón no cambia.
- [ ] **Step 2:** En `app.js`:
  - cada `.pw` lleva `data-word` con el token original; el toque usa eso, no `textContent`;
  - `askWord(button)`: según `hintStep(word, button muestra sílabas, palabra en session.track.miss)`. `"syllables"`: cambia el texto, pone `aria-label`, `seeSyllables` si la frase no está cerrada; el mensaje solo si no está cerrada ni hay micrófono abierto; no cancela la escucha. `"say"`: como hoy (`hearAloud`), y `ReadingLog.askWord` si no está cerrada;
  - `markWords` devuelve cada botón a su texto y quita `aria-label`;
  - `sentenceLines`: dos líneas en vez de «Palabras con ayuda»: «Vio las sílabas» (`miss` que no está en `heard`) y «La oyó» (`heard`).
- [ ] **Step 3:** Textos: `practiceSyllables` (es); `wordsSeen`/`wordsHeard` («Vio las sílabas»/«La oyó», «Saw the syllables»/«Heard it») en lugar de `modeledWords`; en `parentPracticeNote`, «las palabras con las que pidió ayuda». Estilo: la palabra en sílabas no se parte de línea.
- [ ] **Step 4: Verificar en Chrome:** primer toque sin sonido y con sílabas; segundo suena; monosílaba suena al primero; toque silencioso con micrófono abierto mantiene la escucha; releer devuelve la palabra entera y el siguiente toque suena; «Lecturas» separa las dos listas; tema oscuro legible; sin errores de consola.
- [ ] **Step 5:** Documentos. `docs/09` (§4.2 `sup`, `miss`, `said`; §5). `docs/08`: añadir 4.4 como hecha; la «Puerta» pasa de iPad a la Fire HD 10 Kids; «Siguiente paso propuesto» = probar en la Fire. `README.md`: los dos toques.
- [ ] **Step 6:** `bash build.sh && node --test tests/*.test.js` → todo pasa. Commit `Dos toques en una palabra marcada: sílabas y después sonido`
