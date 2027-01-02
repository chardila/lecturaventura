# 📚 LecturAventura

App web (HTML/CSS/JS puro, funciona sin internet) para que niños de 7 a 9 años practiquen lectura, comprensión y ortografía con una aventura de búsqueda del tesoro. Idiomas: **español (es-CO)** e **inglés**.

Basada en [reading-treasure-quest](https://github.com/AllesSuper/reading-treasure-quest) (original en alemán, archivado en `legacy/`). El plan y las ideas pendientes están en `BACKLOG.md`.

## Usar
Abrir `index.html` en el navegador.

## Perfiles y zona de padres
Al abrir la app aparece **¿Quién juega?**, con un perfil por niño. Cada perfil guarda su propio progreso y sus ajustes (idioma, tamaño y tipo de letra, tema, sonido y **cronómetro y comodines**, apagados por defecto; sin ellos el niño no ve ninguna presión de tiempo); el niño no cambia ajustes por su cuenta.
- Los perfiles se crean en la **🔒 Zona de padres** (se entra resolviendo una multiplicación; es una barrera para niños pequeños, no seguridad real). Allí también se editan, se ve el informe de cada niño, se **borra el progreso** de un perfil (conserva sus ajustes), se **elimina** un perfil y se **borra todo**. Cada borrado pide confirmación.
- El idioma es del perfil: un niño puede jugar en inglés y otro en español. La práctica en voz alta solo aparece en perfiles en español.
- Cada jugador se identifica con una **mascota** que elige al entrar por primera vez y puede cambiar en el inicio. Celebra al acertar, anima al fallar y responde al tocarla; no aparece mientras se lee, antes de responder ni en la práctica en voz alta.
- Máximo 8 perfiles. Los datos viven **solo en el dispositivo**: si se borran los datos del navegador, se pierden todos los perfiles.

## Inicio
Un **sendero de campamento** muestra los mundos en el orden en que se abren, y las dos series de historias largas son cabañas a un lado. Al lado (o debajo, con la tableta parada) un panel trae la mascota, la meta de la semana y los botones. **Seguir** lleva al primer mundo abierto con historias sin terminar; si no queda ninguno, a una historia larga. En pantallas angostas el sendero pasa a ser una columna.

## Lectura y preguntas
En la tableta todo queda a la vista: el texto o la pregunta a la izquierda y, a la derecha, el panel con la mascota, los avisos y los botones (con la tableta parada, el panel va abajo). Si el texto no cabe, se desplaza solo su recuadro y un difuminado avisa que sigue. Las respuestas se marcan con ✓ y ✕, no solo con color; en las de adivinar la elegida queda resaltada, sin acierto ni fallo. En un teléfono la página se desplaza entera.

## Cómo se avanza
No hay estrellas, monedas, niveles, rachas, sorpresas ni misiones del día: se ve lo que se ha leído.
- Cada mundo del sendero pide **2 historias distintas** terminadas más que el anterior (0, 2, 4, 6 y 8). Cuentan las cortas, las largas y las de la práctica en voz alta; releer no abre mundos, aunque sí cuenta para la meta de la semana.
- Lo que un perfil ya tenía abierto con las reglas anteriores sigue abierto. Sus estrellas y monedas guardadas no se borran; solo dejan de usarse.
- Se quedan las insignias (una por mundo), la mascota y los aciertos de cada historia.
- Es una decisión de diseño (`docs/superpowers/specs/2026-12-23-sin-puntos-design.md`); no se afirma que mejore la lectura.

## Historias largas
Seis historias originales de ~10 minutos, en español e inglés, en dos series que se abren de una en una: **Mili y Nubi** (cuentos cortos de magia y amistad, para quien lee despacio) y **Dani Mala Pata** (humor en primera persona, más largas). Aparecen como dos **cabañas** en el mapa. En la zona de padres, cada perfil tiene el ajuste **Historias que ve este jugador**: todas, solo las cortas o solo las largas.
- Están en `src/stories-long.js`; para añadir una, se agrega otra historia al mundo (`mili.stories.push(...)` o `dani.stories.push(...)`) y `tests/long-stories.test.js` comprueba largo, frases cortas, tono y preguntas.
- Diseño: `docs/superpowers/specs/2026-10-27-historias-largas-design.md`; plan: `docs/superpowers/plans/2026-10-27-historias-largas.md`.

## Cuentos ilustrados
Botón **Cuentos** en el inicio: veintidós cuentos de [African Storybook](https://www.africanstorybook.org/) y [StoryWeaver](https://storyweaver.org.in/) (Pratham Books), traducidos y adaptados al español de Colombia (con el inglés original). Se leen como un libro, la ilustración junto al texto, y terminan con tres preguntas.
- Cuatro vienen abiertos. **Terminar** una historia nueva (aciertos aparte; releer no cuenta) deja escoger otro cuento entre tres portadas.
- En la zona de padres, cada perfil tiene el ajuste **Abrir todos los cuentos**.
- Importar otro: se agrega a la tabla `STORIES` de `tools/importar-cuentos.js` (con qué imagen va en cada página), se corre `node tools/importar-cuentos.js <número>` para bajar las imágenes a `cuentos/`, se escribe el cuento en `src/books.js` con sus créditos y preguntas, y `node tools/generar-voces.js` (que además pone en cada ruta de imagen la huella de su contenido; hay que correrlo también al corregir una imagen). Las ilustraciones y las traducciones las revisa un adulto antes de publicar.
- Los de StoryWeaver (`sw…`) se importan a mano: se baja el PDF desde el sitio (pide cuenta), se sacan las ilustraciones sin logos con `pdfimages -j`, se guardan en `cuentos/sw<número>/` con el número de página del PDF y se toma la atribución del archivo de texto que viene con la descarga. No se usan sus audios (tienen otra licencia).
- Desbloquear cuentos al terminar es una `hipótesis de producto` (`docs/01-evidence-review.md`): no está demostrado que motive ni que mejore la lectura en una app.
- Diseño: `docs/superpowers/specs/2026-12-23-biblioteca-cuentos-design.md`.

## Práctica en voz alta (solo español)
Botón **Práctica en voz alta** en el panel del inicio. La niña lee una historia frase por frase; la app la escucha y sugiere, sin obligar: si duda, marca las palabras (un toque las muestra en sílabas; otro las dice) y ella decide si lee otra vez o sigue; un adulto puede confirmar con «✓ Estuvo bien». Terminar una historia abre la siguiente. Sin cronómetro; a los 10 minutos ofrece pausar y guardar.
- **Reconocimiento en el aparato (tabletas Fire):** en la zona de padres, un adulto toca **Descargar (46 MB)** una vez. La voz se procesa ahí y no se envía. Al leer, se cierra solo al oír todas las palabras o tras 3 segundos de silencio, o con **✓ Listo**. Sin la descarga, se usa el reconocimiento del navegador.
- En el iPad sin la descarga: Ajustes → Teclado → activar **Dictado**, y aceptar el permiso del micrófono la primera vez. Funciona sin internet.
- Si el navegador no puede escuchar (p. ej. Fire/Silk, Brave en Linux), la app avisa y permite oír cada frase y leerla con un adulto.
- El informe de adultos (⚙️ → Informe) muestra las palabras con ayuda de las últimas prácticas. No muestra palabras por minuto: todavía no hay una medida válida.
- **Lecturas** (zona de padres, un botón por perfil): muestra por semanas lo que la app registró, con recuentos y sin porcentajes ni consejos, distinguiendo lo que aceptó la app, lo que confirmó un adulto, las dudas y lo que no se sabe, con y sin ayuda. El adulto puede anular una sesión y, en las de voz alta, anotar cómo sonó. Son observaciones, no una evaluación: el reconocimiento de voz no está validado.
- La zona de padres permite exportar los perfiles a un archivo (nombres y progreso, sin cifrar) e importarlos; importar sustituye a los del dispositivo.
- Diseño: `docs/superpowers/specs/`; plan: `docs/superpowers/plans/`.

## Voces
Los botones "Escuchar" y "Oír la frase" usan audios pregenerados con voces neuronales (es-CO: Salomé; en: voz de edge-tts), en vez de la voz del navegador. Si un clip no existe o falla, la app usa la voz del navegador como respaldo.
- `audio/es/` y `audio/en/`: un MP3 por texto (historia, frase o palabra), con nombre `<clave>.mp3`; `audio/manifest.json` lista los clips con su tamaño.
- Regenerar tras editar una historia: `node tools/generar-voces.js` (solo crea lo que falta). Requiere `pipx install edge-tts`. Después, `node --test tests/*.test.js` comprueba que todo el texto tenga su audio.
- Las voces solo funcionan abriendo la app desde GitHub Pages u otro `http(s)`; desde un archivo (`file://`) el navegador bloquea la carga y se usa la voz del navegador.
- Sin internet: en la zona de padres, tarjeta **Voces y cuentos para usar sin internet**, un botón por idioma de los perfiles. Pide confirmar (muestra los MB, mejor con wifi), se puede cancelar y al repetir solo baja lo que falta. Los audios y las ilustraciones de los cuentos quedan en el caché `voces-v1` del navegador. No hay service worker: solo se guardan esos archivos, así que para usar la app sin internet la propia página también debe estar disponible sin conexión (instalada en la pantalla de inicio o guardada por el navegador). Safari puede borrar el audio guardado de los sitios que no están en la pantalla de inicio tras ~1 semana sin usarlos: en ese caso volver a pulsar "Descargar voces y cuentos" o instalar la página en la pantalla de inicio.
- Términos de uso: `edge-tts` usa el servicio de lectura de Microsoft Edge sin ser una API oficial; es una zona gris. Uso familiar sin problema práctico, pero no vender ni promocionar la app con estos audios. Si se quisiera publicar, la alternativa es Azure AI Speech con las mismas voces (de pago, con licencia clara).
- Diseño: `docs/superpowers/specs/2026-11-02-voces-pregeneradas-design.md`.

### Cuentos narrados y música
Las páginas en español de los 22 cuentos se oyen con una voz más expresiva (Gemini, acento colombiano). En las historias largas y las del sendero también suenan con Gemini las secciones (español, e inglés con `en-us-storyteller-1`) y las frases en español. Las páginas en inglés de los cuentos también usan `en-us-storyteller-1`. El vocabulario, las palabras sueltas y las lecciones siguen con `edge-tts`.
- Al tocar «Escuchar» suena además una melodía suave (propia, `tools/generar-musica.js`) que sigue al pasar de página y se calla en las preguntas. El botón de la nota musical la apaga; la elección se guarda por perfil.
- **Después de actualizar** hay que volver a tocar «Descargar voces y cuentos» para tener los audios nuevos sin internet; mientras tanto suenan los que ya estaban guardados.
- Narrar: escribir una nota de emoción por página en `tools/narracion-estilos.js` y correr `node tools/generar-narracion.js --book <id>` (o `--all`; `--long` narra las historias largas, `--path` las del sendero y `--books-en` el inglés de los cuentos, sin notas por página; con `--dry-run` solo cuenta lo que falta; con `--batch` usa la API de lotes, con límite diario aparte). Necesita `ffmpeg` y una clave de la API de Gemini en `~/.config/gemini-tts.key`, que nunca va al repositorio. El nivel gratis permite pocas peticiones al día (una por página); con facturación activa se paga por uso.
- `tools/narracion.json` registra lo narrado. Si se edita el texto de una página, `node tools/generar-voces.js` le pone la voz `edge-tts` hasta volver a narrarla. Un adulto escucha los audios nuevos antes de publicarlos: la voz generada puede cambiar u omitir palabras.
- Términos de uso: los de la [API de Gemini](https://ai.google.dev/gemini-api/terms) piden ser mayor de edad y excluyen apps dirigidas a menores y el uso de consumo; es una zona gris. Uso familiar, sin vender ni promocionar la app con estos audios.

## Desarrollo
- Pruebas de la lógica pura: `node --test tests/*.test.js` (`src/practice.js`, `src/recognizer.js`, `src/profiles.js`, `src/mascots.js`, `src/library.js`, `src/voice.js` y el contenido de las historias largas).
- `tests/app-cuentos.test.js` recorre los cuentos en un Chrome sin ventana (`tests/helpers/browser.js`, sin dependencias); se salta si no hay Chrome.
- `tools/generar-voces.js`: genera los audios de `audio/`; `tools/generar-narracion.js` y `tools/generar-musica.js`, la narración y la melodía de los cuentos. `tests/voice*.test.js` y `tests/generar-*.test.js` los prueban.
- `src/content.js`: textos de la interfaz e historias (es/en).
- `src/app.js`: lógica. `src/styles.css`, `src/shell.html`: diseño y estructura (el escenario de campamento está en `shell.html`).
- Colores: todos son tokens de `styles.css`, con un bloque para día y otro para noche; `tests/skin.test.js` vigila que no haya colores sueltos y que se lean.
- `src/trail.js`: estado de cada parada del sendero y destino de «Seguir».
- `src/icons.js`: iconos propios (`Icons.svg("nombre")`); los controles no usan emojis (`tests/icons.test.js`).
- `src/fonts/`: Nunito (licencia OFL); `build.sh` la incrusta en `index.html`.
- `src/mascots.js` y `src/mascots/`: las 21 mascotas (arte de [page-mascot](https://github.com/nilbuild/page-mascot), licencia MIT); `build.sh` las incrusta en `index.html` y `tools/recortar-mascotas.sh` regenera las hojas.
- Después de editar `src/`: `bash build.sh` regenera `index.html`.
- Un mundo aparece en un idioma solo si sus historias tienen texto en ese idioma. Hoy ambos idiomas tienen los 5 mundos (15 historias) más las 6 historias largas.

## Licencia
[MIT](LICENSE) © 2026 Carlos Ardila. La licencia cubre el código. **No cubre los textos ni las imágenes de los cuentos ilustrados** (`cuentos/` y `src/books.js`), que son de sus autores bajo Creative Commons Atribución (CC BY 3.0 o 4.0); cada cuento muestra su autoría, fuente, licencia y los cambios hechos. Los audios generados con `edge-tts` y con Gemini tienen las salvedades de uso indicadas arriba.
