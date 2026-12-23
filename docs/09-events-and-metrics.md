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
| `src` | `asr` o `button` |
| `sup` | apoyos usados antes de cerrar la frase: `audio` (oír la frase), `model` (palabra modelada). La práctica no ofrece texto fácil |
| `miss` | palabras que se modelaron |
| `ms` | tiempo de escucha (§4.5) |

| `out` | Cuándo |
|---|---|
| `first` | el reconocedor la aceptó al primer intento |
| `reread` | la aceptó tras releer |
| `modeled` | hizo falta modelar palabras |
| `unknown` | se avanzó con el botón: **no determinado** |

Releer **no** es un apoyo ni un fallo: es parte de leer. Se guarda para verlo, no para restar.

El botón «Ya la leímos» no dice quién lo pulsó ni cómo se leyó; por eso es `button` y `unknown`, no «confirmado por un adulto».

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

**Frase observada:** `src = asr`. Las demás son no determinadas.

**Frase independiente:** observada, `out` = `first` o `reread`, y `sup` vacío.

| Se muestra | Cálculo | Marca |
|---|---|---|
| Frases leídas sin apoyo | independientes / observadas | `product-hypothesis` |
| Continuidad | `first` sin apoyo / observadas | `product-hypothesis` |
| Palabras que necesitaron modelo | lista de `miss` | `design-choice` |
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
