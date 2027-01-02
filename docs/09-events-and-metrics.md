# 09 — Eventos y métricas (entrega 2.1)

**Estado:** aprobado el 22 de diciembre de 2026, con las propuestas de §10. La implementación son las entregas 2.2 a 2.4.

Las marcas `evidence-supported`, `design-choice` y `product-hypothesis` son las de `docs/CLAUDE.md`. **«Propuesta»** señala lo que decidí al redactar y se puede cambiar.

## 1. Para qué

Saber **en qué condiciones** se leyó algo (sola o con apoyo) antes de sacar conclusiones. La meta es la **fluidez amplia**: precisión, continuidad, expresión y comprensión, no velocidad (`evidence-supported` como definición, `docs/01` §3). Todo lo demás de este documento es `design-choice` salvo que diga otra cosa.

**Objetivos:** distinguir lectura independiente de apoyada; poder recalcular cada métrica desde lo guardado; poder anular una sesión.

**No son objetivos:** diagnosticar, comparar perfiles, puntuar la lectura, recomendar actividades (fase 5), evaluar la voz.

**Sería un fracaso** que la app presentara como medido algo que no sabe.

**Restricciones:** todo en el dispositivo, sin audio ni transcripciones, sin servicios nuevos, sin migrar el almacenamiento, y los datos actuales siguen cargando.

## 2. Situación actual

Se guardan totales (`stats`), las últimas 12 sesiones (`history`) y un resumen por práctica (`practice.sessions`: fecha, historia, palabras, tiempo, palabras con ayuda, relecturas). No se sabe si se oyó el audio antes de leer, si se usó texto fácil, pista o volver al texto, ni si una frase la confirmó el reconocedor o un botón.

## 3. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| A. Un resumen por sesión | Simple, pocos datos | No se puede recalcular ni saber dónde hubo apoyo |
| **B. Un evento por frase y por pregunta (elegido)** | Recalculable y corregible sin fiarse de cada palabra | Ocupa más y exige un límite |
| C. Un evento por palabra | Máximo detalle | Depende de un reconocedor no validado y guarda más del niño |

## 4. Qué se registra

Dentro de cada perfil, en `game.log = { v: 1, sessions: [], seen: {} }`. El perfil queda implícito (no se repite `profileId`). `seen` guarda qué historias se han abierto, para que `first` siga siendo cierto cuando se borran sesiones antiguas (§7).

### 4.1 Sesión

| Campo | Contenido |
|---|---|
| `id` | identificador aleatorio; se conserva al pausar y retomar |
| `story`, `lang` | historia e idioma |
| `mode` | `practice` (voz) o `read` (lectura silenciosa) |
| `day` | fecha, sin hora del día (**Propuesta:** minimizar) |
| `first` | primera vez que este perfil abre esta historia |
| `asr` | si había reconocimiento de voz disponible |
| `done` | se llegó al final |
| `void` | anulada por el adulto |
| `rating` | observación opcional del adulto (§6) |
| `units` | lista de eventos |

No se guarda modelo de dispositivo ni navegador.

### 4.2 Evento de frase (solo práctica)

| Campo | Contenido |
|---|---|
| `k` | `"s"` |
| `sec`, `i` | sección y número de frase |
| `h` | huella corta del texto, para saber si el contenido cambió (**Propuesta:** hace de `contentVersion`, que hoy no existe) |
| `w` | palabras de la frase |
| `n` | intentos con resultado |
| `out` | resultado (tabla de abajo) |
| `src` | `asr`, `adult` o `button` |
| `sup` | apoyos usados antes de cerrar la frase: `audio` (oír la frase), `syl` (se vio una palabra en sílabas), `model` (se oyó una palabra). La práctica no ofrece texto fácil |
| `miss` | palabras con las que se pidió ayuda (primer toque: sílabas; después, audio) |
| `said` | las de `miss` que además se oyeron. Un evento sin `said` es anterior: todas cuentan como oídas |
| `ms` | tiempo de escucha (§4.5) |

| `src` | `out` | Cuándo |
|---|---|---|
| `asr` | `first` | la app la aceptó al primer intento |
| `asr` | `reread` | la aceptó tras releer |
| `adult` | `adult` | se pulsó «✓ Estuvo bien» |
| `asr` | `doubt` | se siguió después de una duda |
| `button` | `unknown` | no se oyó nada, o no hay reconocedor: **no determinado** |

`modeled` solo aparece en datos antiguos (la práctica modelaba palabra por palabra) y cuenta como duda.

La práctica ya no obliga a releer: la app sugiere y quien lee decide (`docs/superpowers/specs/2026-12-22-practica-sin-bloqueos-design.md`). Releer **no** es un apoyo ni un fallo.

El botón «✓ Estuvo bien» no está protegido: la app no sabe quién lo pulsó.

### 4.3 Evento de pregunta

| Campo | Contenido |
|---|---|
| `k` | `"q"` |
| `sec`, `i`, `h` | como arriba |
| `type` | tipo de actividad (de él sale la habilidad: comprensión, ortografía, vocabulario) |
| `level` | `literal`, `inferential` o ausente (**no determinado** hasta la entrega 4.1) |
| `ok` | acertó al primer intento (en el detector, al primer toque); ausente en «predecir» |
| `sup` | `text` (volvió al texto), `hint` (abrió la pista), `easy` (texto fácil, solo en lectura silenciosa) |

No se guarda el tiempo de respuesta: no se quiere premiar la rapidez.

### 4.4 Sección leída (solo lectura silenciosa)

`{ k: "r", sec, sup }` con `audio` o `easy`. Registra la exposición y los apoyos. **No** cuenta palabras leídas: la app no puede saberlo.

### 4.5 Intervalos de tiempo

| Nombre | Desde → hasta | Uso |
|---|---|---|
| `ms` (escucha) | se abre el micrófono → llega un resultado, sumando los intentos con resultado | contexto interno; **no se muestra** |

Incluye la latencia del reconocedor, así que no es tiempo de lectura puro. No se guarda ningún otro tiempo.

## 5. Métricas

Todas se calculan desde los eventos, con funciones puras, sin guardar el resultado. Se excluyen las sesiones `void`.

Cada frase cae en un solo grupo: **aceptada por la app**, **confirmada por un adulto** (ambas, sin y con apoyo), **con duda sin revisar** o **sin determinar**.

| Se muestra | Cálculo | Marca |
|---|---|---|
| Frases por grupo | recuento de cada uno | `design-choice` |
| A la primera | `first` sin apoyo / aceptadas sin apoyo | `product-hypothesis` |
| Vio las sílabas | palabras de `miss` que nunca se oyeron | `design-choice` |
| La oyó | palabras de `said` | `design-choice` |
| Comprensión y vocabulario | `ok` / preguntas con `ok`, separando con y sin apoyo | `design-choice` |
| Expresión | la observación del adulto, sin convertirla en número | `design-choice` |
| Textos nuevos | las mismas métricas solo con `first = true` | `product-hypothesis` |

Reglas:

- Junto a cada proporción se muestra el recuento (`4 de 6`) y cuánto quedó no determinado.
- Sin observaciones se dice «sin datos», nunca 0 %.
- No hay umbrales, niveles de dominio ni puntuación global.
- **No se llama «precisión»** a estas cifras. El reconocedor no está validado, da por buenas las palabras de una o dos letras (salvo «no») y puede fallar en ambos sentidos.
- Retención y transferencia **no se calculan todavía**: necesitan medir tras un intervalo (entrega 5.3).

## 6. Observación del adulto

Al revisar una sesión de práctica en la zona de padres, una pregunta opcional y omisible: **«¿Cómo sonó?»** — palabra por palabra / en grupos de palabras / con expresión.

Es la única vía para la expresión y las pausas, que la app no puede medir. La escala es propia y no está validada: no es un instrumento de evaluación.

## 7. Conservación, borrado y compatibilidad

- **Límite:** 2000 eventos por perfil. Al superarlo se borran las sesiones completas más antiguas. Una historia media genera unos 37 eventos (la más larga, 133), así que caben unas 50 sesiones medias. A unos 150 bytes por evento son ~300 KB por perfil y ~2,4 MB con ocho. El espacio disponible en el iPad no se ha comprobado.
- **Totales antiguos:** `stats`, `history` y `practice` no se tocan. No se reconstruyen eventos del pasado.
- **Borrado:** «reiniciar progreso», borrar un perfil y «borrar todo» eliminan los eventos.
- **Exportar e importar:** van incluidos, sin cifrar; el aviso al exportar ya habla de progreso.
- **Volver atrás:** la versión actual conserva las claves de `game` que no conoce, así que no borraría `log`.
- **Interrupciones:** cada evento se guarda al ocurrir. Al retomar se sigue en la misma sesión, sin duplicar.

## 8. Lo que queda para quien implemente

Nombres de funciones y módulo, cómo calcular la huella `h`, el diseño visual del informe y de la pregunta al adulto.

## 9. Criterios de aceptación de 2.2 y 2.3

- Un perfil guardado hoy carga sin cambios.
- Cada métrica de §5 se obtiene de una lista de eventos de ejemplo, con pruebas.
- Pausar, cerrar la app o salir con ✕ no duplica eventos.
- Ningún evento guarda audio, transcripciones ni la hora del día.
- El límite de 2000 se cumple y nunca parte una sesión.

## 10. Decisiones aprobadas

1. **Observación del adulto** (§6): se incluye y se puede omitir.
2. **Lectura silenciosa** (§4.4): se registran sus apoyos, sin contar palabras.
3. **Límite** (§7): 2000 eventos por perfil.

## Repaso de palabras (roadmap 4.5)

Vive en `practice`, no en el registro de lecturas, y no se muestra en el informe.

| Campo | Contenido |
|---|---|
| `difficult[palabra]` | veces que se pidió ayuda; la palabra sigue en repaso mientras esté aquí |
| `review[palabra]` | `due` (día en que toca), `step` (intervalo), `phrase` y `storyId` de donde pasó. Sin entrada = pendiente ya (perfiles anteriores) |
| `reviews` | últimos 60 resultados: `date`, `word`, `read` («La leí» o «Otra vez luego») |

`read` es lo que eligió quien lee: **no** mide precisión ni dominio. Los intervalos (1, 3 y 7 días, `src/review.js`) son `product-hypothesis`. Al exportar el perfil, el archivo lleva estas palabras y frases.

## Segundo intento en preguntas (`design-choice`)

Tras un primer fallo se marca solo esa opción y se ofrece la pista del ejercicio o, en comprensión y vocabulario, volver al texto. No aplica a «predecir» ni al detector.

| Campo del evento de pregunta | Contenido |
|---|---|
| `ok`, `sup` | **primer intento**, como antes; de aquí salen todos los recuentos de aciertos |
| `ok2` | resultado del segundo intento, con apoyo. Solo existe si `ok` es falso y hubo segundo intento |

El informe muestra «Con segundo intento: X de Y» aparte y no lo suma a los aciertos. Los registros sin `ok2` se leen igual.

## Palabras clave antes de leer (`product-hypothesis`)

Antes de cada historia de la Isla del Tesoro se ven 2 o 3 palabras en sílabas, con audio y un ejemplo (`src/keywords.js`, revisadas por una persona). Habilidad objetivo: vocabulario y reconocimiento de palabras. No se recoge un resultado de esta pantalla.

| Campo de la sesión de lectura | Contenido |
|---|---|
| `pre` | `true` si la historia se empezó a leer desde la pantalla de palabras. No dice si se leyeron u oyeron, y no sale en el informe |

Ninguna palabra debe resolver un ejercicio de su historia; si hay pregunta de vocabulario sobre ella, sale sin ejemplo.

## «Lectura de hoy» (`product-hypothesis`)

Ruta de tres pasos sobre una historia corta: repasar palabras, leerla entera y responder. «Adivinar» y el detector se quedan dentro de la lectura. En inglés no hay repaso. Reglas en `src/route.js`.

| Campo del perfil | Contenido |
|---|---|
| `route` | la ruta del día: `day`, `lang`, `steps`, `done`, `storyId`, `help` y, en lectura silenciosa, `resume` |
| `routeHelp` | últimas 60 respuestas a «¿Qué te ayudó hoy?»: `date`, `choice` (`parts`, `listen`, `text`) |

`choice` es lo que dijo quien lee, **no** una medida de qué apoyo funciona. El informe de lecturas muestra solo cuántas veces se eligió cada opción. Los eventos de frase y pregunta son los mismos que fuera de la ruta.

## Minilecciones de decodificación (`product-hypothesis`)

Nueve lecciones cortas en español (`src/lessons.js`), cada una con un patrón y su habilidad objetivo (`skill`): patrón, cinco palabras y una frase. Las activa el adulto en cada perfil; no se recomiendan solas ni usan el reconocedor.

| Campo del perfil | Contenido |
|---|---|
| `lessons` | identificadores de las lecciones activadas |
| `lessonLog` | últimas 60 lecciones terminadas: `date`, `lesson`, `hard` (palabras marcadas «Me costó») |

`hard` es lo que eligió quien lee, **no** mide precisión ni dominio. Una lección que se deja a medias no se guarda.

Apoyo: Verwimp et al. (2026) y Chan et al. (2023), como principio general (`docs/01`). Chan et al. encontraron respaldo para intervenciones de al menos 30 horas; estas lecciones suman una fracción muy pequeña y no cabe esperar ese efecto.

## Oír las preguntas (`design-choice`)

Las preguntas de comprensión y vocabulario tienen un botón «Oír», que lee la pregunta y las opciones en el orden en que se ven. No está en ortografía ni en «palabra e imagen», porque oírlas resolvería la tarea.

Usarlo antes del primer intento añade `ask` a los apoyos (`sup`) de la unidad `q`, que así cuenta como respuesta **con ayuda**. Es un apoyo de accesibilidad; no se afirma que mejore la lectura.

