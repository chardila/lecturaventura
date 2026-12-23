# Narración expresiva y música en los cuentos — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Las páginas en español de los 22 cuentos se oyen con una voz expresiva de Gemini y una melodía suave aparte que se puede apagar.

**Architecture:** Los MP3 se generan una vez en el computador y reemplazan a los de `edge-tts` en la misma ruta; el manifiesto les añade una huella `v` para que la tableta los vuelva a bajar. La música es un WAV en bucle que la app toca en un segundo `Audio`.

**Tech Stack:** JavaScript sin dependencias (Node ≥ 22, `node --test`), `ffmpeg`, API REST de Gemini.

**Spec:** `docs/superpowers/specs/2026-12-23-narracion-cuentos-design.md`

## Global Constraints

- Modelo `gemini-3.8-flash-tts`, voz `es-419-podcaster-13`, `POST https://generativelanguage.googleapis.com/v1beta/interactions`.
- Clave en `~/.config/gemini-tts.key`, proyecto sin facturación. Nunca en el repo, en argumentos de proceso ni en la salida.
- A Gemini solo se envían textos de cuentos, tal cual están en `src/books.js`.
- Sin pagos. Sin dependencias nuevas.
- Solo páginas `es` de `src/books.js`. Palabras, frases, vocabulario, inglés y mundos no cambian.
- Volumen de la narración: −18 LUFS, MP3 mono.
- `index.html` se regenera con `bash build.sh` en cada commit que toque `src/` (CI lo verifica).
- Repo público: ningún dato de la familia en código ni documentos.
- Rama `feat/narracion-cuentos`; el primer commit es la spec y este plan. Commits terminan con `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Pruebas: `node --test tests/*.test.js` (hoy 296 pasan; tarda más de 2 minutos).

## Dos entregas

- **PR 1 (Tasks 1–5):** código, música y el piloto. Se publica y se prueba en la Fire.
- **PR 2 (Task 6):** los 21 cuentos restantes, solo si la Fire pasó la prueba.

## Review Focus

1. Tocar «Escuchar» y salir antes de que cargue la melodía: no debe empezar a sonar después (Task 3).
2. Audios ya descargados con la voz vieja: la descarga debe ofrecer los nuevos (Task 1). Sin internet y sin volver a bajar suena el audio viejo ya guardado, no la voz del navegador (Task 3).
3. La API responde sin audio o falla: el MP3 anterior queda intacto y la página sigue pendiente (Task 4).
4. Corrida interrumpida a mitad: ni MP3 a medias ni trabajo perdido (Task 4).
5. Música apagada en un perfil: «Escuchar» no la prende, y el otro perfil no se afecta (Task 3).

---

### Task 1: URL con huella y manifiesto

**Files:**
- Modify: `src/voice.js` (`resolve`, `pendingFor`), `tools/generar-voces.js` (`buildManifest`, `main`), `index.html` (build)
- Test: `tests/voice.test.js`, `tests/generar-voces.test.js`

**Interfaces:**
- Produces:
  - Entrada del manifiesto narrada: `{ lang, bytes, v }`; `manifest.music = { "<url?v=…>": bytes }`.
  - `buildManifest(clips, sizeOf, images, extra)` con `extra = { versionOf(clip) -> string|undefined, music: [url] }`, opcional.
  - `writeManifest()` exportada de `generar-voces.js`: lee contenido, `tools/narracion.json` (si existe), calcula huellas y escribe `audio/manifest.json`. `main` la usa.
  - `shaOf(rel) -> string` exportada: primeros 8 hex del SHA-1 del archivo (sin `?…`), `""` si no existe.
  - Registro `tools/narracion.json`: `{ "<clave>": { sha, voice, style } }`. Un clip lleva `v = sha` solo si `record[key].sha === shaOf(url)`.

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/voice.test.js
test("resolve y pendingFor: un clip con huella lleva ?v=", function () {
  var k = Voice.key("es", "Hola mundo");
  var m = { version: 1, clips: {} };
  m.clips[k] = { lang: "es", bytes: 3, v: "abcd1234" };
  var url = "audio/es/" + k + ".mp3?v=abcd1234";
  assert.equal(Voice.resolve(m, "es", "Hola mundo"), url);
  // tener guardado el audio viejo (sin huella) no cuenta
  assert.deepEqual(Voice.pendingFor(m, "es", function (u) { return u === "audio/es/" + k + ".mp3"; }), [{ url: url, bytes: 3 }]);
});
test("pendingFor: la música se baja con cualquier idioma", function () {
  var m = { version: 1, clips: {}, music: { "audio/musica/cuento.wav?v=1": 9 } };
  assert.deepEqual(Voice.pendingFor(m, "en", function () { return false; }), [{ url: "audio/musica/cuento.wav?v=1", bytes: 9 }]);
});

// tests/generar-voces.test.js
test("buildManifest: huella solo donde la hay, y música", function () {
  var clips = [{ key: "a", lang: "es", text: "a" }, { key: "b", lang: "es", text: "b" }];
  var m = G.buildManifest(clips, function () { return 5; }, undefined,
    { versionOf: function (c) { return c.key === "a" ? "ff00" : undefined; }, music: ["audio/musica/cuento.wav?v=1"] });
  assert.deepEqual(m, { version: 1, clips: { a: { lang: "es", bytes: 5, v: "ff00" }, b: { lang: "es", bytes: 5 } },
    music: { "audio/musica/cuento.wav?v=1": 5 } });
});
```

- [ ] **Step 2:** `node --test tests/voice.test.js tests/generar-voces.test.js` → FAIL en las tres nuevas.
- [ ] **Step 3:** Implementar. Las pruebas existentes de `buildManifest` no cambian (sin `extra` no hay `v` ni `music`).
- [ ] **Step 4:** Correr lo mismo → PASS. Luego `bash build.sh && node tools/generar-voces.js` → «Generados: 0, fallidos: 0» y `git diff audio/manifest.json` vacío.
- [ ] **Step 5:** Commit `feat: huella en los audios narrados y música en el manifiesto`.

---

### Task 2: La melodía

**Files:**
- Create: `tools/generar-musica.js`, `audio/musica/cuento.wav`
- Modify: `tools/generar-voces.js` (`writeManifest` pasa `music`), `audio/manifest.json`
- Test: `tests/generar-musica.test.js`, `tests/voice-coverage.test.js`

**Interfaces:**
- Consumes: `writeManifest()`, `shaOf`.
- Produces: `melody() -> Int16Array` (mono, 24000 Hz); ruta `audio/musica/cuento.wav`; `manifest.music` con `"audio/musica/cuento.wav?v=<shaOf>"`.

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/generar-musica.test.js
var M = require("../tools/generar-musica.js");
test("melodía: bucle de 17,6 s, suave y siempre igual", function () {
  var s = M.melody();
  assert.equal(s.length, Math.floor(24000 * 0.55 * 8 * 4));
  var peak = s.reduce(function (p, x) { return Math.max(p, Math.abs(x)); }, 0);
  assert.ok(peak <= 2400 && peak > 2300, "pico " + peak);
  assert.deepEqual(M.melody(), s);
});

// tests/voice-coverage.test.js
test("cobertura: la música de los cuentos está en el manifiesto", function () {
  var manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "audio", "manifest.json"), "utf8"));
  var urls = Object.keys(manifest.music || {});
  assert.equal(urls.length, 1);
  assert.match(urls[0], /^audio\/musica\/cuento\.wav\?v=[0-9a-f]{8}$/);
});
```

- [ ] **Step 2:** Correr ambos archivos → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar. Es la melodía de la muestra aprobada:

```js
var R = 24000, STEP = 0.55, CHORDS = [[60,64,67,72],[57,60,64,69],[53,57,60,65],[55,59,62,67]];
var ORDER = [0,1,2,3,2,1,2,1];
// nota k del acorde ci: midi = CHORDS[ci][ORDER[k]] + 12; f = 440 * 2^((midi-69)/12); empieza en (ci*8+k)*STEP s
// muestra: sin(2πft) · e^(−3t) · min(1, 200t), durante 1.6 s, sumada en (inicio+i) % total (el final da la vuelta)
// al terminar, escalar para que el pico sea 2400
```

Ejecutado como script escribe el WAV PCM de 16 bits (cabecera RIFF a mano).
- [ ] **Step 4:** `node tools/generar-musica.js && node tools/generar-voces.js`, correr las pruebas → PASS. `ffprobe audio/musica/cuento.wav` → 17.6 s.
- [ ] **Step 5:** Commit `feat: melodía propia para los cuentos`.

---

### Task 3: La música en la app

**Files:**
- Modify: `src/profiles.js` (`SETTING_KEYS`, `normalizeProfile`, `addProfile`, `checkSetting`), `src/app.js` (`baseState`, `tryUnlock`, `show`, `renderTask`, `renderPage`, eventos `speak` y `music`, `visibilitychange`, API `LeseAbenteuer`), `src/icons.js`, `src/content.js` (`musicOn`, `musicOff`), `src/styles.css` si hace falta, `tests/helpers/browser.js`, `index.html`
- Test: `tests/profiles.test.js`, `tests/app-cuentos.test.js`

**Interfaces:**
- Consumes: `manifest.music`, `loadManifest()`, `fetchClip(url)`.
- Produces: ajuste de perfil `music: boolean` (por defecto `true`); `startMusic()`, `stopMusic()`; `LeseAbenteuer.musicPlaying() -> boolean`; iconos `music` y `music-off`; botón `.icon-btn[data-act="music"]` al final de `.book-head`, con `aria-pressed` y `aria-label` «Apagar la música» / «Prender la música» (en: «Turn music off» / «Turn music on»).

**Respaldo sin internet:** si `fetchClip` falla con una URL `…?v=`, busca en el caché la misma ruta sin huella (el audio viejo ya descargado) antes de pasar a la voz del navegador. Prueba: subprueba en `tests/app-cuentos.test.js` que siembra `voces-v1` con la ruta sin huella, sirve 404 al MP3 y comprueba que no se llama a `speechSynthesis.speak`.

**Comportamiento (de la spec):** empieza al tocar «Escuchar» en una página de cuento; sigue al pasar o devolver página; se detiene al llegar a las preguntas, al salir de la sesión y al ocultar la app. Prender el botón la inicia en ese momento. `stopSpeech()` **no** la toca (`renderPage` lo llama en cada página). El botón se actualiza en su sitio, sin volver a pintar la página (cortaría la voz).

- [ ] **Step 1: Pruebas que fallan**

```js
// tests/profiles.test.js
test("ajuste music: prendida por defecto y por perfil", function () {
  var store = Profiles.emptyStore();
  var a = Profiles.addProfile(store, { name: "Uno", lang: "es" }).profile;
  var b = Profiles.addProfile(store, { name: "Dos", lang: "es" }).profile;
  assert.equal(a.music, true);
  assert.equal(Profiles.updateProfile(store, a.id, { music: false }).ok, true);
  assert.equal(b.music, true);
  assert.equal(Profiles.updateProfile(store, a.id, { music: "no" }).ok, false);
  assert.equal(Profiles.parseStore(JSON.stringify(store)).profiles[0].music, false);
});
```

En `tests/app-cuentos.test.js`, con `library(page)` y `tap` existentes (`const on = () => LeseAbenteuer.musicPlaying();`, esperar `w(500)` tras cada acción):

| Subprueba | Pasos sobre `c0350` | `musicPlaying()` |
|---|---|---|
| no suena sola | abrir | `false` |
| empieza y sigue | `speak` → `toTasks` | `true`, `true` en la página 2 |
| se detiene al salir | `speak` → `quit` | `false` |
| se detiene en las preguntas | `speak`, `toTasks` hasta que no haya `.book-count` | `false` |
| salir antes de cargar | `click(speak)` y `click(quit)` sin esperar, `w(1500)` | `false` |
| apagada se respeta | `music` → `speak`; `page.load()` y volver a entrar al perfil (sin `library()`, que borra `localStorage`), repetir `speak` | `false`, `false`; `state().music === false` |
| prender inicia | con la música apagada, tocar `music` | `true` |

- [ ] **Step 2:** `node --test tests/profiles.test.js tests/app-cuentos.test.js` → FAIL.
- [ ] **Step 3:** Implementar. `musicEl = new Audio()` con `loop = true`; se desbloquea en el mismo primer toque que `voiceEl`. Un contador `musicId` (como `speakId`) descarta una carga que llega tarde. Si no hay manifiesto, música o `play()` falla: silencio, sin aviso. En `tests/helpers/browser.js` añadir `--autoplay-policy=no-user-gesture-required` y el tipo `.wav: audio/wav`.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → todo PASS.
- [ ] **Step 5:** Abrir la app en `python3 -m http.server`, revisar que el botón quepa a 1280×800 y 375×720.
- [ ] **Step 6:** Commit `feat: música en los cuentos, con botón para apagarla`.

---

### Task 4: Herramienta de narración

**Files:**
- Create: `tools/generar-narracion.js`, `tools/narracion-estilos.js` (empieza como `module.exports = {};`)
- Test: `tests/generar-narracion.test.js`

**Interfaces:**
- Consumes: `writeManifest()`, `shaOf(rel)`, `Voice.key`, `Voice.clipUrl`.
- Produces:
  - `narracion-estilos.js`: `{ "<bookId>": ["nota de la página 1", …] }`, en inglés.
  - `pageClips(books, estilos, ids) -> [{ key, bookId, page, text, style }]`; `style = BASE + " " + nota`. Lanza `Error` si un id no existe o sus notas no son tantas como sus páginas. Después de validar, deja **una entrada por `key`** (la primera gana): dos páginas con el mismo texto comparten MP3 y registro.
  - `pending(pages, record, shaOf) -> pages`: falta si no hay registro, o difiere `sha`, `voice` o la huella de `style` (8 hex de SHA-1).
  - `requestBody(page) -> object`, `audioFrom(response) -> Buffer` (lanza si no hay audio).
  - `suspicious(text, seconds) -> boolean`: menos de 5 o más de 22 caracteres por segundo.
  - `narrate(pages, deps) -> Promise<{ done, failed, stopped, suspects }>` con `deps = { synthesize(page) -> Promise<Buffer wav>, save(page, wav) -> Promise<{ sha, seconds }>, record(key, entry), sleep(ms) }`. Los errores de `synthesize` llevan `status` (HTTP).
- CLI: `node tools/generar-narracion.js (--book <id>… | --all) [--dry-run]`. `--dry-run` no lee la clave ni llama a la API; informa cuántas páginas faltan. Con `--all`, los cuentos sin notas cuentan como pendientes y no son error.

- [ ] **Step 1: Pruebas que fallan** (sin red ni clave)

```js
var N = require("../tools/generar-narracion.js");
var books = [{ id: "x", pages: [{ es: "Hola." }, { es: "Adiós." }] }];
var estilos = { x: ["cheerful", "sad"] };

test("pageClips: una por página, con estilo; las notas deben cuadrar", function () {
  var p = N.pageClips(books, estilos, ["x"]);
  assert.deepEqual(p.map(function (c) { return [c.page, c.text]; }), [[1, "Hola."], [2, "Adiós."]]);
  assert.ok(p[1].style.endsWith(" sad"));
  assert.throws(function () { N.pageClips(books, { x: ["una"] }, ["x"]); }, /x/);
  assert.throws(function () { N.pageClips(books, estilos, ["y"]); }, /y/);
});

test("pageClips: un texto repetido se narra una sola vez", function () {
  var p = N.pageClips([{ id: "x", pages: [{ es: "Fin." }, { es: "Fin." }] }], estilos, ["x"]);
  assert.equal(p.length, 1);
  assert.ok(p[0].style.endsWith(" cheerful"));
});

test("requestBody: modelo, voz, texto intacto y estilo", function () {
  var p = N.pageClips(books, estilos, ["x"])[0], b = N.requestBody(p);
  assert.equal(b.model, "gemini-3.8-flash-tts");
  assert.deepEqual(b.generation_config, { speech_config: [{ voice: "es-419-podcaster-13" }] });
  assert.deepEqual(b.response_format, { type: "audio" });
  assert.deepEqual(b.input, [{ type: "user_input", content: [{ type: "text", text: "Hola.",
    annotations: [{ type: "speech_metadata", style: p.style }] }] }]);
});

test("audioFrom: saca el audio o falla", function () {
  var r = { steps: [{ type: "model_output", content: [{ type: "audio", data: Buffer.from("abc").toString("base64") }] }] };
  assert.equal(String(N.audioFrom(r)), "abc");
  assert.throws(function () { N.audioFrom({ steps: [] }); });
});

test("narrate: ante dos 429 seguidos se detiene y conserva lo hecho", async function () {
  var p = N.pageClips(books, estilos, ["x"]), saved = [], waits = [], n = 0;
  var r = await N.narrate(p, {
    synthesize: async function () { if (n++) throw Object.assign(new Error("cuota"), { status: 429 }); return Buffer.from("w"); },
    save: async function () { return { sha: "s", seconds: 1 }; },
    record: function (k) { saved.push(k); }, sleep: async function (ms) { waits.push(ms); }
  });
  assert.deepEqual([r.done, r.stopped, saved], [1, true, [p[0].key]]);
  assert.deepEqual(waits, [60000]);
});

test("narrate: una respuesta sin audio no guarda ni anota, y sigue", async function () {
  var saved = 0;
  var r = await N.narrate(N.pageClips(books, estilos, ["x"]), {
    synthesize: async function (p) { if (p.page === 1) throw new Error("sin audio"); return Buffer.from("w"); },
    save: async function () { saved++; return { sha: "s", seconds: 1 }; },
    record: function () {}, sleep: async function () {}
  });
  assert.deepEqual([r.done, r.failed, saved, r.stopped], [1, 1, 1, false]);
});

test("pending: vuelve a narrar si cambia el archivo o la nota", function () {
  var p = N.pageClips(books, estilos, ["x"]);
  var record = {};
  p.forEach(function (c) { record[c.key] = N.entry(c, "s1"); });
  assert.equal(N.pending(p, record, function () { return "s1"; }).length, 0);
  assert.equal(N.pending(p, record, function () { return "otro"; }).length, 2);
  assert.equal(N.pending(N.pageClips(books, { x: ["cheerful", "angry"] }, ["x"]), record, function () { return "s1"; }).length, 1);
});

test("suspicious: duración rara para el texto", function () {
  var text = "a".repeat(120);
  assert.equal(N.suspicious(text, 10), false);
  assert.equal(N.suspicious(text, 2), true);
  assert.equal(N.suspicious(text, 40), true);
});
```

(`entry(page, sha) -> { sha, voice, style }` también se exporta.)

- [ ] **Step 2:** `node --test tests/generar-narracion.test.js` → FAIL.
- [ ] **Step 3:** Implementar.
  - `BASE`, textual: `Colombian Spanish children's storyteller reading a bedtime story aloud to a young child. Very expressive and playful, clear diction, unhurried, with dramatic pauses and a different voice for each character.`
  - `synthesize`: `fetch` con cabecera `x-goog-api-key` leída del archivo; en error, `status` y los primeros 300 caracteres del cuerpo.
  - 429: `sleep(60000)` y un reintento; si vuelve 429, detener. Otros errores: un reintento, contar `failed`, seguir. 401/403: detener.
  - `save`: WAV a un temporal fuera del repo; medir primero (`ffmpeg -af ebur128=peak=true -f null -`) y aplicar una ganancia constante `volume=` hacia −18 LUFS sin pasar de −2 dBTP (no `loudnorm` de una pasada, que aplana susurros y gritos); luego `-ar 24000 -ac 1 -b:a 64k -f mp3` a `<destino>.tmp` (ya ignorado por git) y `rename`. Segundos con `ffprobe`.
  - `record`: escribe `tools/narracion.json` completo tras cada página (tmp + rename), claves ordenadas.
  - Al final, siempre (también si se detuvo): `writeManifest()`; imprime hechas, fallidas, pendientes y las sospechosas como `bookId pág. N`.
- [ ] **Step 4:** Pruebas → PASS. `node tools/generar-narracion.js --book c0074 --dry-run` → falla pidiendo 12 notas (correcto hasta Task 5).
- [ ] **Step 5:** Commit `feat: herramienta para narrar los cuentos con Gemini`.

---

### Task 5: Piloto «El pajarito astuto»

**Files:**
- Modify: `tools/narracion-estilos.js`, `audio/es/*.mp3` (12), `audio/manifest.json`, `tools/narracion.json`

- [ ] **Step 1:** Escribir las 12 notas de `c0074`, leyendo cada página: emoción y quién habla, una o dos frases. Ejemplo de la muestra aprobada: `A booming, proud shout for the vulture.`
- [ ] **Step 2:** `node tools/generar-narracion.js --book c0074` → «hechas 12, fallidas 0». Anotar cuántas peticiones permitió la cuota si se detiene.
- [ ] **Step 3:** `node --test tests/*.test.js` → PASS.
- [ ] **Step 4: Parada obligatoria.** La persona abre la app local (`python3 -m http.server`), lee el cuento con «Escuchar» y lo aprueba: texto fiel, emoción, voz pareja entre páginas, volumen de la música. No seguir sin su visto bueno.
- [ ] **Step 5:** Commit `feat: «El pajarito astuto» narrado`.
- [ ] **Step 6:** Con la cuota observada, calcular los días que faltan para las 268 páginas restantes. Si son demasiados, parar y consultarlo; no activar facturación.
- [ ] **Step 7:** README: narración (herramienta, registro, clave, revisión por un adulto), música y su botón, volver a pulsar «Descargar voces y cuentos» tras actualizar, y en términos de uso: los términos de la API de Gemini piden mayoría de edad y excluyen apps dirigidas a menores y el uso de consumo; uso familiar, no vender ni promocionar la app con estos audios.
- [ ] **Step 8:** `bash build.sh && node --test tests/*.test.js` → PASS. Commit, push y PR 1.
- [ ] **Step 9: Parada obligatoria.** Tras publicar, en la Fire: voz y música a la vez, sin salto audible en el bucle, y modo avión después de descargar. No empezar Task 6 sin su visto bueno.

---

### Task 6: Los 21 cuentos restantes (PR 2)

**Files:**
- Modify: `tools/narracion-estilos.js`, `audio/es/*.mp3`, `audio/manifest.json`, `tools/narracion.json`

No se añade una prueba que exija narración en todas las páginas: una página editada debe poder publicarse con la voz de respaldo.

- [ ] **Step 1:** Rama nueva desde `main`. Escribir las 268 notas restantes, cuento por cuento.
- [ ] **Step 2:** `node tools/generar-narracion.js --all`, repitiendo otro día si la cuota lo detiene. Termina cuando `--all --dry-run` informa 0 pendientes. Commit por tanda.
- [ ] **Step 3:** La persona escucha primero las sospechosas y luego **todas** las demás (la duración no detecta una palabra cambiada). Rehacer una página = cambiar su nota y volver a correr.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS. Commit, push y PR 2.
- [ ] **Step 5:** Borrar la clave en AI Studio y el archivo.
