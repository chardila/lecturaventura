# Reconocimiento en la tableta (entrega 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que un adulto pueda descargar Vosk en la tableta y la práctica en voz alta escuche ahí, sin que la voz salga del aparato.

**Architecture:** Una regla pura decide cuándo termina la lectura (`src/listening.js`). `src/vosk-recognizer.js` ofrece la misma interfaz que el reconocedor actual (más `finish()`) y gestiona el modelo; `Recognizer` lo usa solo si el modelo está instalado. La librería y el modelo se publican en `voz/`, fuera de `index.html` y del repositorio.

**Tech Stack:** JS sin dependencias de desarrollo; vosk-browser 0.0.8; vosk-model-small-es-0.42; `node --test`; `bash build.sh`.

**Spec:** `docs/superpowers/specs/2026-12-22-practica-sin-bloqueos-design.md` (§5, §6, §9).

## Global Constraints

- Motor: Vosk solo con el modelo instalado; si no, el del navegador. Nunca por nombre de navegador.
- La descarga la inicia un adulto en la zona de padres. **Practicar nunca descarga el modelo.**
- Sin limitar el vocabulario (`KaldiRecognizer(sampleRate)` sin gramática).
- La voz se procesa en la tableta; no se guarda ni se envía.
- Fin de lectura: todas las palabras, «Listo», silencio tras hablar (3000 ms) o máximo (60000 ms). Los tiempos son `product-hypothesis`.
- Librería y modelo con suma verificada; si fallan, **la publicación falla**.
- Sin el modelo, o si Vosk falla, se practica como hoy.
- Textos de interfaz en `src/content.js`; los de práctica solo en `es`, los de zona de padres en `es` y `en`.
- Tras tocar `src/`: `bash build.sh` y subir `index.html`.
- Repositorio público: nada de datos familiares.

## Datos de vosk-browser 0.0.8 (comprobados leyendo el código)

- `Vosk.createModel` **no sirve**: solo escucha `load`; un fallo emite `error` y la promesa no se resuelve. Usar `new Vosk.Model(url)` con `on("load")`, `on("error")` y plazo.
- `load` descarga a IndexedDB (base `/vosk`, almacén `FILE_DATA`) y no repite si existe la clave `"/vosk/" + url.replace(/[\W]/g, "_") + "/extracted.ok"`. Si no existe, **descarga sola**. Al montar, copia a memoria toda la base: solo debe contener un modelo.
- `model.terminate()` antes de cargar falla; se cancela con `model.worker.terminate()`.
- Cada bloque de audio produce una respuesta (`result`, `partialresult` o `error`). Tras `retrieveFinalResult()`, el resultado final es la respuesta que llega cuando ya se recibieron todas las de los bloques. `remove()` emite un `result` más, que se ignora.
- No informa del avance de la descarga.

## Review Focus

- Cancelar (✕, «Oírla», «Seguir») mientras se pide el permiso del micrófono: el micrófono se suelta al concederse y no se escucha nada. (Tarea 2)
- El navegador borró IndexedDB: la práctica no descarga; la tarjeta vuelve a ofrecer la descarga. (Tarea 3)
- La app pasa a segundo plano escuchando: el micrófono se cierra y se puede seguir. (Tarea 4)
- La descarga falla o se cancela a medias: se avisa, no queda «instalado» y se puede reintentar. (Tarea 3)
- El reconocedor no responde tras «Listo» o no llega a cargar: hay salida por plazo. (Tarea 2)

---

### Task 1: Cuándo termina la lectura

**Files:** Create `src/listening.js`, `tests/listening.test.js`. Modify `build.sh` (añadir tras `practice.js`).

**Interfaces — Produces:** `Listening.CONFIG = { silenceMs: 3000, maxMs: 60000, tailMs: 500, level: 0.02 }`; `Listening.create(expected, startedAt) -> tracker` con `tracker.heard(text, now)` (texto acumulado, finales más parcial), `tracker.level(rms, now)` y `tracker.reason(now) -> "all" | "silence" | "max" | null`. Consume `Practice.alignReading`.

- [ ] **Step 1: Tests** (frase `"El gato duerme en la cama."`, inicio en 0)
  - sin texto ni sonido: `reason(59999) === null`, `reason(60000) === "max"`
  - `heard("el gato",1000)`: `reason(3999) === null`, `reason(4000) === "silence"`
  - el mismo texto repetido no reinicia: `heard("el gato",1000); heard("el gato",3000)` → `reason(4000) === "silence"`
  - **pausa sonando las sílabas:** `heard("el gato",1000); level(0.05,3500)` → `reason(4000) === null`, `reason(6500) === "silence"`
  - ruido sin texto no inicia el silencio: `level(0.5,1000)` → `reason(30000) === null`
  - `heard("el gato duerme en la cama",2000)`: `reason(2499) === null`, `reason(2500) === "all"`
  - si el parcial cambia y ya no coincide todo, `"all"` se anula
- [ ] **Step 2:** `node --test tests/listening.test.js` → FAIL (no existe el módulo)
- [ ] **Step 3:** Implementar `src/listening.js` con el mismo patrón IIFE y `module.exports` que `practice.js`; en Node obtiene `Practice` con `require`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → todo pasa
- [ ] **Step 5:** Commit `Fin de la lectura: todas las palabras, silencio o máximo`

### Task 2: Motor Vosk y elección de motor

**Files:** Create `src/vosk-recognizer.js`, `tests/vosk-recognizer.test.js`. Modify `src/recognizer.js`, `build.sh` (tras `recognizer.js`).

**Interfaces — Consumes:** `Listening.create`. **Produces:**
- `Recognizer.setEngine(fn | null)`; `create(opts)` elige: fábrica de pruebas, motor, navegador. `isSupported()` incluye el motor.
- `VoskEngine.session(opts, io) -> { start(), stop(), finish() }`. `opts`: `expected, onStart, onInterim, onFinal, onError(code), onEnd`. `io`: `openMic(onChunk) -> Promise<{sampleRate, close()}>` (`onChunk(audioBuffer, rms)`), `loadModel() -> Promise<model>`, `now()`, `every(ms, fn) -> cancel()`.
- `stop()` descarta y no llama a nada más. `finish()` cierra y entrega: `onFinal(text)` si hay texto, y `onEnd()`; antes de `onStart`, solo `onEnd()`.
- Constantes: `VoskEngine.DRAIN_MS = 10000`, `VoskEngine.LOAD_MS = 60000`.

- [ ] **Step 1: Tests** con `io` y modelo falsos (reloj manual):
  - normal: `onStart` una vez; `onInterim` recibe finales + parcial; al cumplirse el silencio se cierra el micrófono, se llama `retrieveFinalResult()` una vez y con la respuesta final llegan `onFinal("el gato duerme")` y `onEnd`, en ese orden
  - un `result` que llega con bloques aún sin responder se acumula y no se toma como final
  - el `result` posterior de `remove()` no llama a nada
  - sin respuesta final a los 10000 ms: entrega lo acumulado y `onEnd`
  - `finish()` antes de `onStart`: solo `onEnd`; el micrófono que se conceda después se cierra
  - `stop()` con `openMic` pendiente: al resolverse se llama `close()` y no hay ningún callback
  - `openMic` rechaza con `{name:"NotAllowedError"}` → `onError("not-allowed")` y `onEnd`; otro error → `"other"`
  - `loadModel` rechaza, o no responde en 60000 ms → `onError("other")`, `onEnd` y micrófono cerrado
  - `Recognizer`: con `setEngine(f)`, `isSupported()` es true y `create` usa `f`; `setFactory` tiene prioridad; `setEngine(null)` lo retira
- [ ] **Step 2:** `node --test tests/vosk-recognizer.test.js` → FAIL
- [ ] **Step 3:** Implementar. `start()` llama a `openMic` de forma síncrona (gesto del usuario) y a `loadModel` en paralelo; empieza cuando están los dos. Se cuentan bloques enviados y respuestas recibidas. `every(200, …)` consulta `tracker.reason`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → todo pasa
- [ ] **Step 5:** Commit `Motor Vosk con la misma interfaz que el reconocedor del navegador`

### Task 3: Publicar el modelo, y descargarlo o borrarlo en la zona de padres

**Files:** Create `tools/preparar-voz.sh`, `tools/voz-LICENCIA.txt` (atribución Apache-2.0 de vosk-browser y del modelo, con enlace a la licencia), `tests/vosk-model.test.js`. Modify `src/vosk-recognizer.js`, `src/app.js`, `src/content.js`, `src/styles.css`, `.github/workflows/pages.yml`, `.gitignore` (`voz/`).

**Interfaces — Produces:**
- `tools/preparar-voz.sh <dir>` deja `vosk.js`, `modelo-es-0.42.tar.gz` (contenido bajo `model/`) y `LICENCIA.txt`; URLs y sumas copiadas de `spike/vosk/preparar.sh`; todo o nada.
- `VoskModel.MB = 46`; `VoskModel.storageKey(url) -> string`; `VoskModel.available() -> bool` (WebAssembly, `getUserMedia`, IndexedDB y protocolo distinto de `file:`); `isInstalled() -> Promise<bool>`; `load() -> Promise<model>` (una sola vez por página; rechaza si no está instalado, sin descargar); `install() -> { done: Promise, cancel() }`; `remove() -> Promise`.
- `VoskEngine.browserIO() -> io` (con `loadModel: VoskModel.load`); en `app.js`, `syncEngine()`: si `isInstalled()`, `Recognizer.setEngine(opts => VoskEngine.session(opts, VoskEngine.browserIO()))`; si no, `setEngine(null)`. Se llama en `init` y tras instalar o borrar.

- [ ] **Step 1: Test** `storageKey("https://a.b/voz/m-1.tar.gz") === "/vosk/https___a_b_voz_m_1_tar_gz/extracted.ok"`; `available()` es false sin `window`. Ejecutar → FAIL.
- [ ] **Step 2:** Implementar `VoskModel` y `browserIO`. Reglas:
  - `isInstalled` abre `/vosk` sin versión; si salta `onupgradeneeded`, aborta (no crear la base); sin almacén o sin clave → false; cierra la conexión.
  - `load` comprueba `isInstalled`, inserta `voz/vosk.js` una vez, usa `new Vosk.Model(url)` con `load`, `error` y `LOAD_MS`. Al rechazar, termina el worker y en esa página se hace `setEngine(null)`.
  - `install` borra la base `/vosk` (quita también el modelo de la página de prueba), crea el modelo con plazo de 10 min; `cancel` termina el worker y borra la base.
  - `remove` termina el modelo y borra la base; si queda bloqueada, rechaza pidiendo recargar.
  - `browserIO`: `AudioContext` nuevo por escucha, `createScriptProcessor(4096,1,1)`, `echoCancellation`, `noiseSuppression`, un canal; `close()` para las pistas y cierra el contexto.
- [ ] **Step 3:** `tools/preparar-voz.sh`, y en `pages.yml` el paso «Reconocimiento de voz»: `bash tools/preparar-voz.sh _site/voz` **sin** `||`.
- [ ] **Step 4:** Tarjeta en `renderParentsHome` (solo si `profileLangs()` incluye `es` y `available()`): «Descargar (46 MB)» con `confirm()`; mientras tanto «Descargando y preparando… N s. No cierres esta pantalla.» y «Cancelar»; instalado: «Listo en esta tableta» y «Borrar»; error con reintento. Salir de la zona cancela. `speechNotice` tiene variante instalada (es y en): «La app no graba ni guarda la voz. El reconocimiento se hace en esta tableta; si no pudiera cargarse, se usa el del navegador, que puede enviar el audio a su fabricante.»
- [ ] **Step 5: Verificar la publicación** (el PR omite `build`, así que se ejecuta aquí):
  `bash tools/preparar-voz.sh $SCRATCH/sitio/voz` → tres archivos. Una copia del guion con una suma alterada → sale distinto de 0 y no crea la carpeta.
- [ ] **Step 6: Verificar en Chrome** sirviendo `$SCRATCH/sitio` (con `index.html` y `audio/`) con `python3 -m http.server`: descargar (queda «Listo»); recargar (sigue «Listo», sin pedir el `.tar.gz`); borrar la base a mano y recargar (ofrece descargar y practicar no pide el `.tar.gz`); cancelar a medias y reintentar; renombrar el `.tar.gz` (muestra error, no queda instalado).
- [ ] **Step 7:** `bash build.sh && node --test tests/*.test.js` → todo pasa. Commit `Modelo de voz: publicación verificada y descarga desde la zona de padres`

### Task 4: Conectar la práctica, documentar y retirar la prueba

**Files:** Modify `src/app.js`, `src/content.js`, `README.md`, `docs/08-roadmap.md`. Create `docs/10-adr-reconocimiento.md`. Delete `spike/vosk/`; quitar su paso de `pages.yml`.

**Interfaces — Consumes:** `rec.finish`, `onStart`, `opts.expected`, `VoskModel.load`.

- [ ] **Step 1: Comprobar el fallo** en Chrome con un reconocedor falso que tenga `finish`: hoy el segundo toque cancela en vez de entregar.
- [ ] **Step 2:** Implementar en `practiceListen` y `reviewListen`:
  - `create` recibe `expected` (frase o palabra).
  - Si `rec.finish`: «Preparando el micrófono…» hasta `onStart`; entonces `listenStart = Date.now()`, «Te escucho…» y el botón dice «✓ Listo». El segundo toque (pasado 1 s) llama `finish()`. Sin `finish`, todo como hoy.
  - El botón recupera su texto al terminar o cancelar.
  - `visibilitychange` oculto → `cancelListening()`.
  - `startPractice` y `startReview` precargan con `VoskModel.load()` si está instalado (ignorando el rechazo).
- [ ] **Step 3: Verificar de extremo a extremo con Vosk real** en localhost, sustituyendo `getUserMedia` por un `MediaStreamDestination` que reproduce clips de `audio/es`: lectura completa → aceptada y cierra sola; pausa de 2 s a media frase → no la corta; un tramo omitido → duda; silencio y «Listo» → «No te escuché»; ✕ mientras escucha → sin errores; pestaña oculta → micrófono cerrado; repaso de palabra → cierra. Sin errores de consola. Repetir una práctica sin modelo: como hoy.
- [ ] **Step 4:** ADR (contexto, decisión, alternativas del §2, consecuencias, licencias), README (descarga y privacidad), roadmap (entrega 1 publicada; entrega 2 en rama) y borrar `spike/vosk` y su paso.
- [ ] **Step 5:** `bash build.sh && node --test tests/*.test.js` → todo pasa. Commit `La práctica escucha en la tableta; fuera la página de prueba`

## Después de publicar (no se puede comprobar antes)

En la Fire: descargar el modelo; una historia completa sin recargas ni cierres, con audios entre frases; una pausa a media frase; modo avión con la app abierta. Se anota el resultado; sin esto la entrega 2 no está aceptada.
