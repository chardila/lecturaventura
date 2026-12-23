# Biblioteca de cuentos ilustrados

**Estado:** APROBADO (2026-12-23) · **Fecha:** 2026-12-23 · **Etiqueta:** `diseño`

## Intención

Ofrecer cuentos escritos e ilustrados por personas, con licencia abierta, en vez de crear más con IA; y leerlos como un libro ilustrado. Los cuentos nuevos se abren como premio por terminar de leer.

## Metas

- Más cuentos para leer, con la ilustración junto al texto.
- Texto en español de Colombia (perfiles en `es`) y el original en inglés (perfiles en `en`).
- Terminar un cuento o historia abre un cuento nuevo, que escoge quien juega.
- Cada cuento muestra su autoría y licencia.

## No metas (primera etapa)

- StoryWeaver (queda como segunda fuente; no se probó la descarga con cuenta ni se leyeron sus términos).
- Práctica en voz alta con estos cuentos.
- Ilustrar las historias que ya existen.
- Importación masiva o que la app descargue cuentos de internet.

## Antimetas

- Que los ejercicios sean un peaje: el premio no depende de aciertos.
- Presión: nada de «te faltan X», cronómetro ni contadores.
- Publicar una traducción que no haya revisado un adulto.

## Enfoques

**Dónde viven los cuentos**

| | Qué hace | Coste |
|---|---|---|
| A | Biblioteca aparte, solo para leer. | El más rápido; no comprueba comprensión. |
| **B (elegido)** | Biblioteca aparte con 3 preguntas al final. | Hay que escribir las preguntas. |
| C | Dentro de los mundos del sendero, con preguntas completas y versión fácil. | Mucho trabajo por cuento y hay que encajarlo en un tema. |

**Qué desbloquea:** terminar (elegido) o acertar. Con aciertos, quien más necesita leer recibiría menos cuentos.

**Imagen:** junto al texto (elegido por el adulto) o al terminar la página. Junto al texto es más atractivo, pero permite adivinar por la imagen; es un riesgo aceptado (ver `BACKLOG.md`, punto 5) y se compensa en parte con preguntas que se respondan leyendo.

## Fuentes y licencia

- Texto original: https://github.com/global-asp/asp-source (`en/`). Hay además traducciones al español de voluntarios en https://github.com/global-asp/global-asp (`es/`): sirven de consulta, no se copian.
- Imágenes: https://github.com/global-asp/asp-imagebank (`medium/<id>/NN.jpg`, 546×546).
- Solo **CC BY**, en el texto y en las imágenes. CC BY-NC queda fuera por simplicidad.
- CC BY permite traducir y adaptar con crédito, enlace a la licencia, indicación del cambio y sin sugerir que los autores avalan la app.
- Cada cuento guarda y muestra: título original, **todas las líneas de crédito del archivo fuente** (autoría, ilustración y, si las hay, adaptación o traducción), African Storybook como origen, enlace, licencia y «Traducido y adaptado al español de Colombia». La versión de la licencia se toma de la fuente: el archivo solo dice «CC-BY».
- El README debe decir que la licencia MIT no cubre estos textos ni imágenes.

## Primeros 12 cuentos

Todos CC BY según el archivo del cuento y la tabla de `asp-imagebank`. Leídos en inglés; se quitaron cuatro con temas inapropiados (0111, 0115, 0141, 0158) y se cambiaron por otros más largos.

| Id | Título original | Palabras | Páginas | Tema | Abierto al inicio |
|---|---|---|---|---|---|
| 0350 | A house for mouse | 98 | 11 | un ratón busca casa | sí |
| 0095 | Zama is great! | 127 | 12 | rutina de la mañana | sí |
| 0004 | Goat, Dog, and Cow | 148 | 8 | por qué el perro persigue carros | sí |
| 0089 | Khalai talks to plants | 163 | 8 | una niña y las plantas | |
| 0027 | Decision | 185 | 16 | un pueblo resuelve sus problemas | |
| 0074 | The clever little bird | 318 | 12 | elegir un rey de las aves | |
| 0256 | My first pair of shoes | 318 | 12 | los primeros zapatos | sí |
| 0110 | A tiny seed (Wangari Maathai) | 412 | 12 | biografía | |
| 0092 | Hare and Tortoise again | 461 | 14 | dos rivales se ayudan | |
| 0291 | What Vusi's sister said | 503 | 13 | un regalo que se pierde en el camino | |
| 0294 | Grandma's bananas | 528 | 10 | la abuela y sus bananos | |
| 0243 | Holidays with grandmother | 564 | 20 | vacaciones en el pueblo | |

**Imágenes revisadas (2026-12-23):** las 12 tienen ilustración para cada página. 0004 es dibujo en blanco y negro; las de 0110 son anchas y con mucho margen blanco (se les puede recortar el margen, indicándolo en los créditos); en 0350 el número de archivo no sigue el de la página desde la página 9.

## Traducción y preguntas

- Se traduce desde el inglés. Se adaptan vocabulario y giros; **se conservan nombres, lugares y cultura**, que las ilustraciones muestran. Frases cortas.
- 3 preguntas por cuento, de opción múltiple como las actuales, en `es` y `en`: una literal, una de secuencia o causa y una de inferir o vocabulario. Deben responderse con el texto, no con solo mirar las imágenes.
- Sin versión fácil ni preguntas entre páginas.
- **Primero 3 cuentos completos (0350, 0004, 0092)** para aprobar el tono; después los otros 9. Nada se publica sin revisión.

## Pantallas

**Biblioteca** (botón «Cuentos» en el panel del inicio):

```
┌ ← Mapa        Cuentos ─────────────────────────────┐
│ [portada]  [portada]✓  [portada]  [portada]        │
│  título     título      título     título          │
│ [portada🔒] [portada🔒] [portada🔒] [portada🔒]     │
└────────────────────────────────────────────────────┘
```

**Página** (pantalla propia, no la de la lección):

```
Tableta acostada                         Parada
┌ ✕  ▓▓▓░░░░░░░  3/11 ────────────┐      ┌ ✕ ▓▓▓░░░ 3/11 ┐
│                  │ «Puedes venir│      │               │
│   ILUSTRACIÓN    │  a dormir    │      │  ILUSTRACIÓN  │
│                  │  conmigo»…   │      │               │
│                  │              │      │ texto         │
│  [← Atrás]  [🔊 Escuchar]  [Siguiente →]│ [←] [🔊] [→]  │
└──────────────────────────────────┘      └───────────────┘
```

**Elegir el próximo** (al final, después de los aciertos):

```
┌──── Escoge tu próximo cuento ────┐
│  [portada]  [portada]  [portada] │
└──────────────────────────────────┘
```

## Comportamiento

### Lectura
- Portada, páginas, 3 preguntas, final. Se puede volver a la página anterior.
- En las preguntas, «volver al texto» deja hojear **todo** el cuento.
- Sin cronómetro ni comodines, aunque el perfil los tenga activados.
- Si la imagen no carga, la página se lee igual.
- Los créditos se ven al terminar y desde la portada en la biblioteca.
- Salir a mitad no guarda la página: se empieza de nuevo (como las historias actuales).

### Qué cuenta
- Un cuento terminado cuenta como una historia: para la semana, para abrir mundos (también para el aviso de mundo nuevo), en el informe y en el registro de lectura (modo silencioso).
- No da insignia ni cambia «Seguir».
- «Historias que ve este jugador» (todas, cortas, largas) no afecta la biblioteca.

### Desbloqueo
- Al empezar hay 4 cuentos abiertos.
- La **primera vez** que se termina cualquier historia o cuento (sendero, larga, práctica en voz alta o biblioteca), se ofrecen 3 portadas cerradas al azar y se escoge 1. Releer no abre nada.
- Se guardan cuántas elecciones hay pendientes y **una sola oferta** de 3 portadas: si se cierra la app, sigue esperando en la biblioteca. La oferta siguiente se sortea al mostrarla.
- Con menos de 3 cerrados se ofrecen los que queden; con ninguno, no aparece nada.
- Perfiles que ya tienen historias terminadas empiezan con 4, sin premios retroactivos.
- Las portadas cerradas se ven en la biblioteca con candado; al tocarlas: «Se abre al terminar una historia».
- Zona de padres, por perfil: **Abrir todos los cuentos** (apagado). Encendido, no se acumulan elecciones. Al apagarlo vuelve a lo ganado, sin cerrar lo que ya se terminó.
- «Borrar progreso» vuelve a los 4 iniciales.

## Restricciones técnicas

- HTML/CSS/JS sin dependencias; `bash build.sh` genera `index.html`.
- Los cuentos van **fuera de `CONTENT.worlds`**: dentro aparecerían en el sendero y la práctica en voz alta, y no tienen insignia. Hay que incluirlos a propósito donde se cuentan historias terminadas y donde se generan las voces.
- Las imágenes son archivos aparte (~7 MB para 12 cuentos), no van dentro de `index.html`. `.github/workflows/pages.yml` debe copiar su carpeta.
- La imagen de cada página se indica **explícitamente** en los datos: el número de archivos no siempre coincide con el de páginas (suele sobrar uno o dos). Cada cuento se revisa con una hoja de contactos.
- Voces: un audio por página en `es` y `en`, sin frases ni palabras sueltas, salvo la palabra de una pregunta de vocabulario.
- Sin internet: la descarga de la zona de padres incluye las imágenes junto con las voces, y muestra el peso total.
- Guardado: campos nuevos en `game` (abiertos, elecciones pendientes) y un ajuste nuevo por perfil. Sin cambiar la versión del formato; exportar e importar siguen igual.

## Cómo se comprueba

- Pruebas de datos: cada cuento tiene créditos, licencia CC BY, texto `es` y `en`, imágenes que existen, 3 preguntas y audio.
- Pruebas de la regla de desbloqueo: inicio, primera vez, relectura, dos pendientes, quedan 2, no queda ninguno, abrir todo, borrar progreso, perfil antiguo.
- Un cuento terminado abre mundos y cuenta en la semana.
- En el navegador, ambas orientaciones y sin internet tras descargar.
- En la Fire: nitidez de las imágenes (546 px en media pantalla puede verse borroso), tamaño del texto y audio.

## Evidencia y habilidades

| Parte | Habilidad que trabaja | Cómo se ve el resultado | Etiqueta |
|---|---|---|---|
| Leer el cuento ilustrado | lectura de texto conectado, vocabulario | cuento terminado en el registro de lectura | `design-choice` |
| 3 preguntas al final | comprensión literal, secuencia o causa, inferencia o vocabulario | aciertos por cuento en el informe | `design-choice` |
| Desbloquear al terminar y escoger entre 3 | hábito y autonomía | cuántos cuentos se terminan | `product-hypothesis` |

Fuente propuesta para revisión (ya listada en `docs/01-evidence-review.md`): Marinak y Gambrell (2008), tercer grado, 75 niños, con libros físicos, leído solo en resúmenes: https://drum.lib.umd.edu/handle/1903/1969. No demuestra que desbloquear cuentos en una app mejore la motivación ni la lectura.

El diseño «sin puntos» dice «no se añaden premios nuevos». Aquí se añade uno, a sabiendas: el premio es más lectura.

## Decisiones de quien diseña, para revisar

1. Los 12 cuentos y los 4 que empiezan abiertos.
2. Solo CC BY.
3. Sin premios retroactivos; las elecciones pendientes se acumulan.
4. Los cuentos abren mundos, pero no dan insignia.
5. Sin cronómetro en los cuentos.
6. Práctica en voz alta y StoryWeaver, para después.

## Queda a quien construya

Organización del código, formato de los datos, herramienta de importación y estilo de las pantallas.

## Adenda: segunda fuente, StoryWeaver

- Tres cuentos de Pratham Books, texto e ilustraciones bajo CC BY 4.0: «Too Much Noise», «Annual Haircut Day» y «Ammachi's Incredible Investigation». Los audios «Read-Along» del sitio (CC BY-NC-ND) no se usan.
- Identificadores `sw<número>` para no chocar con los de African Storybook. Entran cerrados; los cuatro iniciales no cambian.
- Se unen páginas cortas y se omiten ilustraciones repetidas, para que haya más texto por imagen. La traducción se hizo desde el inglés.
- Descartados en la revisión de 10: violencia o amenazas («Mission Cycle», «Paplu»), tema sensible o demasiado denso («How Old is Muttajji?», «Tok Tok»), sin cadena causal para preguntar («A Pebble in My Shoe»), y dudosos que el adulto puede rescatar («The Night the Moon Went Missing»: la niña sale sola de noche al mar; «The Weightlifting Princess»: la trama gira en alcanzar un peso y un matrimonio planeado).

### Segunda tanda de StoryWeaver (siete cuentos, 10 en total de esa fuente)

- «Stage Fright», «The Grand Patch-up», «What's That Smell?», «Too Many Bananas», «A Friend for Little Goat», «Lazy Mama» y «Kaakaasaurus» (en este se suavizaron los insultos). Todos sin los datos finales.
- Descartados: «A Whistling Good Idea» (una niña arma sola un mecanismo para apagar la estufa con la olla a presión), «The Girl Who Could Not Stop Laughing» (humor de pedos y baño), «The Laddoo Code» (corto y trata de esconderle comida a los amigos), «Apu's Giant Earthquake» (consejos de sismo que habría que verificar antes de dárselos a un niño), «The Case of the Missing Water» (enfrentamiento con un adulto desconocido y muy largo), «The Elephant Bird» y «Dum Dum-a-Dum Biryani» (demasiado largos; solo se leyó el comienzo).
- El límite de la letra intermedia bajó de 160 a 150 caracteres: había páginas justo por debajo que obligaban a desplazar con letra grande. La prueba ahora revisa todas las que están cerca de cada límite.
