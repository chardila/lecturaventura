# Biblioteca de cuentos ilustrados: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sección «Cuentos» con 12 libros ilustrados de licencia abierta, 3 preguntas al final y un cuento nuevo como premio por terminar.

**Architecture:** Los cuentos viven en `src/books.js` (fuera de `CONTENT.worlds`) y la lógica de desbloqueo en `src/shelf.js` (pura). La lectura reutiliza la sesión actual: cada página es una sección sin tareas y las preguntas van en la última. Las imágenes son archivos en `cuentos/`.

**Tech Stack:** HTML/CSS/JS sin dependencias, `node --test`, ImageMagick y `edge-tts` solo como herramientas de desarrollo.

**Spec:** `docs/superpowers/specs/2026-12-23-biblioteca-cuentos-design.md`

## Global Constraints

- Sin dependencias en la app; `bash build.sh` regenera `index.html` y se sube.
- Solo CC BY. Cada cuento muestra todas las líneas de crédito de la fuente, «African Storybook», enlace, licencia con su versión y «Traducido y adaptado al español de Colombia».
- Se conservan nombres, lugares y cultura; frases cortas; preguntas que se respondan leyendo, no mirando la imagen.
- Nada de «te faltan X», cronómetro ni comodines en los cuentos. El premio no depende de aciertos.
- Textos de interfaz en `es` y `en`. `app.js` sin emojis (`tests/icons.test.js`); colores solo por tokens (`tests/skin.test.js`).
- Sin cambiar la versión del formato de guardado.
- Nada se publica (ni PR a `main`) sin que un adulto revise las traducciones.
- Rama: `feat/biblioteca-cuentos`.

## Review Focus

1. `game.books` ausente, mal formado o con ids que no existen (perfil importado): la biblioteca abre con los 4 iniciales. → Tarea 1
2. Doble toque en una portada ofrecida: se abre un solo cuento. → Tarea 1
3. «Abrir todos» encendido con elecciones pendientes, y luego apagado: no se ofrece nada encendido y no se cierra lo terminado. → Tarea 1
4. Imagen que no carga (sin internet, `file://`): la página se lee y se avanza. → Tarea 4, verificación en navegador
5. Volver a páginas anteriores: no duplica palabras leídas ni registros. → Tarea 4

## Datos de los 12 cuentos

Fuente del texto: `https://raw.githubusercontent.com/global-asp/asp-source/master/en/<archivo>`. Imágenes: `https://raw.githubusercontent.com/global-asp/asp-imagebank/master/medium/<id>/NN.jpg`. Enlace de crédito: `http://africanstorybook.org/stories/<slug>`. La licencia sale de https://global-asp.github.io/stories/master.html.

`01` es la portada. Salvo indicación, la página N usa la imagen N+1; los archivos sobrantes no se descargan.

| Id | Archivo (sin `.md`) | Slug | CC BY | Páginas | Inicial | Imágenes de página |
|---|---|---|---|---|---|---|
| 0350 | 0350_a-house-for-mouse | house-mouse | 3.0 | 11 | sí | 02–09, 11, 12, 13 |
| 0004 | 0004_goat-dog-and-cow | goat-dog-and-cow | 3.0 | 8 | sí | 02–09 |
| 0092 | 0092_hare-and-tortoise-again | hare-and-tortoise-again | 3.0 | 14 | | 02–15 |
| 0095 | 0095_zama-is-great | zama-great | 3.0 | 12 | sí | 02–13 |
| 0089 | 0089_khalai-talks-to-plants | khalai-talks-plants | 4.0 | 8 | | 02–09 |
| 0027 | 0027_decision | decision | 4.0 | 16 | | 02–17 |
| 0074 | 0074_the-clever-little-bird | clever-little-bird | 3.0 | 12 | | 02–13 |
| 0256 | 0256_my-first-pair-of-shoes | my-first-pair-shoes-0 | 4.0 | 12 | sí | 02–13 |
| 0110 | 0110_a-tiny-seed-the-story-of-wangari-maathai | tiny-seed-story-wangari-maathai | 4.0 | 12 | | 02–13, margen recortado |
| 0291 | 0291_what-vusis-sister-said | what-vusis-sister-said | 3.0 | 13 | | 02–14 |
| 0294 | 0294_grandmas-bananas | grandma%E2%80%99s-bananas | 3.0 | 10 | | 02–11 |
| 0243 | 0243_holidays-with-grandmother | holidays-grandmother | 4.0 | 20 | | 02–21 |

---

### Task 1: Lógica de desbloqueo (`src/shelf.js`)

**Files:**
- Create: `src/shelf.js`, `tests/shelf.test.js`
- Modify: `src/profiles.js` (`defaultGame`, `SETTING_KEYS`, `normalizeProfile`, `checkSetting`, `addProfile`), `tests/profiles.test.js`, `build.sh` (antes de `profiles.js`)

**Interfaces — Produces:**
- `Shelf.openIds(books, game, finished, allOpen) -> {id: true}`
- `Shelf.earn(books, game, finished, wasFinished, allOpen) -> void` (suma una elección pendiente)
- `Shelf.offer(books, game, finished, allOpen, rng) -> id[]` (0 a 3; guarda la oferta activa)
- `Shelf.choose(game, id) -> boolean`
- `Shelf.asStory(book) -> {id, title, level: 1, book, sections: [{text: {es, en}, img, tasks}]}` (solo la última sección lleva `book.tasks`)
- `Shelf.world(books) -> {id: "cuentos", emoji, color, name, stories}`
- Guardado: `game.books = {won: id[], pending: number, offer: id[]}`. Ajuste de perfil `allBooks: boolean` (por defecto `false`). `books[i].initial: boolean`.

- [ ] **Step 1: Pruebas que fallan**, con 8 libros de juguete `a`–`h` (iniciales `a`–`d`):
  - inicio: `openIds` = `a`–`d`; con `allOpen` = los 8.
  - `earn` primera vez → `pending` 1; con `wasFinished` o `allOpen` → sin cambio.
  - `offer` sin pendientes → `[]`; con pendiente → 3 ids cerrados, distintos; una segunda llamada devuelve los mismos.
  - `choose` de un ofrecido → `true`, abierto, `pending` baja, `offer` vacía; repetido o no ofrecido → `false`.
  - dos pendientes: la segunda oferta no incluye el ya elegido.
  - quedan 2 cerrados → oferta de 2; ninguno → `[]` y `earn` no suma; `pending` nunca supera los cerrados.
  - `allOpen` con pendiente → `offer` devuelve `[]`; al apagarlo vuelve la elección, y un cuento en `finished` sigue abierto.
  - `game.books` = `undefined`, `"x"`, `{won: ["zz"], offer: ["zz"], pending: -3}` → se comporta como inicio, sin lanzar.
  - `asStory`: tantas secciones como páginas; `tasks` solo en la última.
  - En `profiles.test.js`: perfil antiguo → `allBooks === false` y `game.books` por defecto; `resetProgress` los reinicia; `updateProfile(..., {allBooks: "on"})` falla.
- [ ] **Step 2:** `node --test tests/shelf.test.js tests/profiles.test.js` → FAIL.
- [ ] **Step 3:** Implementar. Mismo patrón IIFE + `module.exports` que `library.js`.
- [ ] **Step 4:** `node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** Commit `feat: desbloqueo de cuentos`.

### Task 2: Importar las imágenes (`tools/importar-cuentos.js`)

**Files:**
- Create: `tools/importar-cuentos.js`, `tests/importar-cuentos.test.js`, `cuentos/<id>/NN.jpg`

**Interfaces — Produces:**
- `parseSource(md) -> {title, pages: string[], credits: string[]}` (une las líneas de cada página; `credits` son todas las líneas `* …` salvo `License` y `Language`)
- `node tools/importar-cuentos.js <id>`: descarga portada y las imágenes de la tabla (nombres originales) a `cuentos/<id>/` e imprime el esqueleto JS del cuento con el inglés y los créditos. Para 0110 recorta con `convert -fuzz 3% -trim +repage -bordercolor white -border 16`.

- [ ] **Step 1: Prueba que falla** de `parseSource` con un fragmento de 2 páginas, saltos de línea internos y una línea `* Adaptation: Nina Orange`.
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar. Sin shell para `convert` (`execFile`); falla con mensaje claro si una descarga no es JPEG.
- [ ] **Step 4:** Ejecutar → PASS. Importar los 12 ids. Comprobar: `du -sh cuentos` ≈ 7 MB (0027 pesa 2 MB; no recomprimir).
- [ ] **Step 5:** Hoja de contactos de 0350, 0092 y 0110 (`montage -label '%t' cuentos/<id>/*.jpg /tmp/...`) y confirmar que cada imagen corresponde a su texto.
- [ ] **Step 6:** Commit `feat: imágenes de los cuentos`.

### Task 3: Tres cuentos completos (0350, 0004, 0092)

**Files:**
- Create: `src/books.js`, `tests/books.test.js`
- Modify: `build.sh` (antes de `shelf.js`)

**Interfaces — Produces:** `var BOOKS = [...]`, exportado con `module.exports`. Cada libro:
```js
{ id: "c0350", initial: true, title: { es, en }, cover: "cuentos/0350/01.jpg",
  pages: [{ img: "cuentos/0350/02.jpg", es, en }],
  tasks: [/* 3, misma forma que en content.js: {type, q:{es,en}, options:{es,en}, answer, word?} */],
  credits: { original, lines: ["Text: …", "Illustration: …"], source: "African Storybook", url, license: "CC BY 3.0", licenseUrl, changes: { es, en } } }
```

- [ ] **Step 1: Pruebas que fallan** para cada libro: id único `c\d{4}`; `es` y `en` no vacíos en título, páginas y preguntas; cada `img` y `cover` existe en disco; 3 tareas con `type` `quiz` o `vocab`, 3–4 opciones distintas por idioma y `answer` válido; las `vocab` traen `word` en ambos idiomas y esa palabra aparece en el texto; `license` empieza por `CC BY ` sin `NC`; `credits.lines` y `url` no vacíos; páginas en `es` de máximo 90 palabras.
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Escribir los tres libros: esqueleto de la Tarea 2, traducción desde el inglés y 3 preguntas (literal, secuencia o causa, inferencia o vocabulario). La consulta a `global-asp/es/` es opcional y no se copia.
- [ ] **Step 4:** Ejecutar → PASS.
- [ ] **Step 5:** Commit `content: tres cuentos ilustrados`.
- [ ] **Step 6: Pedir al adulto que lea los tres textos** y ajustar tono antes de la Tarea 7. Las Tareas 4–6 pueden seguir.

### Task 4: Biblioteca y lectura

**Files:**
- Modify: `src/app.js`, `src/content.js` (textos), `src/styles.css`, `tests/library.test.js`

**Interfaces:**
- Consumes: `BOOKS`, `Shelf.*` (Tarea 1).
- Produces: `allWorlds()` = `CONTENT.worlds.concat([Shelf.world(BOOKS)])`; `renderBooks()` (pinta en `#screen-world`); `renderPage()`; `loadImage(img, url)` (usa `fetchClip(url)`; si falla, `img.src = url`); acciones `books`, `page-back`, `page-next`, `book-credits`; atributo `data-book="<id>"`.
- Textos (`es` / `en`): `books` «Cuentos»/«Storybooks», `bookLocked` «Se abre al terminar una historia»/«Opens when you finish a story», `pageBack` «Atrás»/«Back», `credits` «Créditos»/«Credits».

- [ ] **Step 1: Prueba que falla** en `library.test.js`: terminar `c0350` cuenta en `finishedCount` y abre el segundo mundo junto con otra historia (`openedBy` con la lista que incluye `Shelf.world`).
- [ ] **Step 2:** Implementar integración:
  - `finishedCount` y `openedBy` reciben `allWorlds()`; `findStory` y `anyStory` también miran los cuentos; `allStories`, el sendero y la práctica no.
  - `finishSession`: en un cuento la insignia no se muestra **ni se guarda** en `state.badges`.
  - En un cuento no hay cronómetro ni comodín aunque `state.timers` sea verdadero; `elapsed` se calcula siempre desde `startedAt` (si no, el informe guarda 0 segundos).
  - Al pasar de página: `stopSpeech()`, `ignoreTapsUntil` de 400 ms y liberar el `blob:` de la imagen cuando termine de cargar.
  - Palabras leídas: se suman una sola vez al terminar, no en `nextSection`.
  - `textPeekHtml` en un cuento muestra el texto de todas las páginas, sin marcar vocabulario.
- [ ] **Step 3:** Pantallas. Botón «Cuentos» en `homePanelHtml` (icono `book`). Rejilla de portadas (✓ terminados, candado en cerrados; botón «Créditos» en los abiertos). Página propia con barra de progreso, ✕, imagen, texto en `.lesson-scroll`, «Atrás», «Escuchar» y «Siguiente»; dos columnas acostada, imagen arriba parada; en teléfono la página se desplaza. `img` con `alt=""`. Créditos también en el final del cuento.
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** En el navegador (1280×800, 800×1280 y 375 de ancho): leer `c0004` entero, ir y volver páginas (el informe cuenta las palabras una vez), responder, ver créditos; con las imágenes bloqueadas se puede terminar; con cronómetro activado no aparece en el cuento y el informe registra segundos mayores que 0.
- [ ] **Step 6:** Commit `feat: biblioteca de cuentos ilustrados`.

### Task 5: Escoger el próximo cuento y ajuste de adultos

**Files:**
- Modify: `src/app.js` (`finishSession`, `renderBooks`, `parentAction`, `renderProfileForm`, manejador de `data-pset`), `src/content.js`, `src/styles.css`

**Interfaces:** Consumes `Shelf.earn/offer/choose`. Produces atributo `data-book-pick="<id>"`. Textos: `chooseNext` «Escoge tu próximo cuento»/«Pick your next storybook», `allBooksLabel` «Abrir todos los cuentos»/«Open all storybooks».

- [ ] **Step 1:** En `finishSession`, leer `wasFinished` **antes** de marcar `state.finished`, llamar `Shelf.earn` para cualquier historia (incluida la práctica) y guardar.
- [ ] **Step 2:** Mostrar la oferta al final y arriba de la biblioteca; al tocar, `Shelf.choose`, guardar y abrir la biblioteca. Los toques se ignoran 400 ms (`ignoreTapsUntil`).
- [ ] **Step 3:** Interruptor `allBooks` en el formulario de perfil (incluirlo en `parentDraft`, `newDraft` y convertir `on/off` a booleano como `timers`).
- [ ] **Step 4:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 5:** En el navegador: terminar una historia nueva → 3 portadas; recargar sin escoger → siguen en la biblioteca; releer → nada; encender y apagar «Abrir todos».
- [ ] **Step 6:** Commit `feat: escoger un cuento al terminar`.

### Task 6: Voces, sin internet y publicación

**Files:**
- Modify: `src/voice.js`, `tools/generar-voces.js`, `src/app.js` (`downloadVoices`, `voicesCardHtml`), `src/content.js`, `.github/workflows/pages.yml`, `tests/voice.test.js`, `tests/voice-coverage.test.js`, `tests/generar-voces.test.js`, `audio/`

**Interfaces — Produces:**
- `Voice.clipsFor(content, practice, books)`: añade por libro el texto de cada página (`es`, `en`) y la `word` de las preguntas `vocab`; sin frases ni palabras sueltas.
- `buildManifest(clips, sizeOf, images)`: añade `manifest.images = {"cuentos/…jpg": bytes}`.
- `Voice.pendingFor(manifest, lang, isCached) -> [{url, bytes}]`: audios del idioma y todas las imágenes.

- [ ] **Step 1: Pruebas que fallan** para las tres firmas, con un libro de juguete; la cobertura exige que cada `img` y `cover` esté en `manifest.images`.
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar. El título de la tarjeta de descarga pasa a «Voces y cuentos para usar sin internet». `pages.yml`: `cp -r cuentos _site/` (y «index.html al día» sigue igual).
- [ ] **Step 4 (solo con el tono ya aprobado, Tarea 3, Step 6; aplica también a los pasos siguientes):** `node tools/generar-voces.js --dry-run` (anotar MB), luego sin `--dry-run`.
- [ ] **Step 5:** `bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 6:** En el navegador servido por `http`: descargar, cortar la red y leer un cuento con imagen y audio.
- [ ] **Step 7:** Commit `feat: voces e imágenes de los cuentos sin internet`.

### Task 7: Los otros 9 cuentos

**Files:** Modify: `src/books.js`, `tests/books.test.js`, `audio/`

**Requiere:** el visto bueno del tono (Tarea 3, Step 6).

- [ ] **Step 1:** Añadir a la prueba: 12 libros, 4 con `initial` (`c0350`, `c0095`, `c0004`, `c0256`). Ejecutar → FAIL.
- [ ] **Step 2:** Escribir los 9 como en la Tarea 3. En 0110, `credits.changes` dice además que se recortó el margen de las ilustraciones.
- [ ] **Step 3:** `node tools/generar-voces.js && bash build.sh && node --test tests/*.test.js` → PASS.
- [ ] **Step 4:** Commit `content: nueve cuentos más`.
- [ ] **Step 5:** Pedir la revisión de los 9 textos.

### Task 8: Documentación y comprobación final

**Files:** Modify: `README.md`, `LICENSE` sin cambios, `docs/08-roadmap.md`, `docs/01-evidence-review.md`

- [ ] **Step 1:** README: sección «Cuentos ilustrados» (cómo se abren, ajuste de adultos, cómo importar), créditos y que la MIT no cubre textos ni imágenes de `cuentos/` y `src/books.js`. Evidencia: Marinak y Gambrell para desbloqueo, marcada `product-hypothesis`.
- [ ] **Step 2:** `node --test tests/*.test.js` → PASS; recorrido completo en el navegador en ambas orientaciones.
- [ ] **Step 3:** Commit `docs: biblioteca de cuentos`.
- [ ] **Step 4:** Lista para la Fire (la prueba el adulto): nitidez de las imágenes (546 px), tamaño del texto, audio y descarga sin internet.
