# 08 — Roadmap

**Estado:** propuesta para revisión · **Fecha:** 22 de diciembre de 2026, actualizado el 1 de enero de 2027 · **Base:** `docs/07-current-state-audit.md` (los códigos R, V, D y A vienen de allí).

Si las prioridades de `BACKLOG.md` difieren, se propone que mande este documento. Las referencias de `docs/01` y `docs/06` **no se han verificado** contra las fuentes; las etiquetas de abajo dependen de ellas.

## Cómo se ordena

1. Primero lo que evita perder datos o publicar algo roto.
2. Luego lo que mejora la experiencia y **no depende** de cómo se comporte el reconocimiento de voz.
3. Definir qué se mide antes de medir, y medir antes de adaptar o recomendar.
4. Nada que use lo que "oye" la app como evidencia de aprendizaje hasta probarlo en el dispositivo real.

Cada entrega es un cambio pequeño, con pruebas y su propio PR. Las marcadas con **Decisión** no se empiezan sin aprobación (`docs/CLAUDE.md`).

**Etiquetas:** `evidencia` (respaldo en `docs/01`, como principio general, no como eficacia de esta app) · `diseño` (decisión de producto) · `hipótesis` (hay que evaluarla) · `técnico`.
**Tamaño relativo:** S, M, L.

## Ya hecho

| Entrega | PR |
|---|---|
| Publicar solo la app (R-01) | #5 |
| Práctica sin atascos del micrófono (V-01, V-02, R-02, R-03) | #6 |
| «Ya la leímos» no cuenta como lectura | #7 |
| Documentación fundacional y auditoría | #8 |
| 0.1 Pruebas en cada PR | #9 |
| 0.2 Proteger los datos guardados | #10 |
| 1.1 Vocabulario sin revelar la respuesta | #11 |
| 1.10 «Oír la frase» y «Ya la leímos» cierran el micrófono | #12 |
| 1.13 Las pausas de la práctica no se pierden | #13 |
| 1.4 Sin estrellas en «¿Quién juega?» | #14 |
| 1.9 Semana y fechas | #15 |
| 1.8 Aviso sobre la voz | #16 |
| 1.7 Accesibilidad | #17 |
| 1.2 Informe sin porcentajes engañosos | #18 |
| 1.3 Cronómetro apagado por defecto | #19 |
| 1.5 Volver al texto durante las preguntas | #20 |
| 1.6 Dificultad a petición | #21 |
| 1.11 Sin palabras por minuto para quien lee | #22 |
| 1.12 Informe sin palabras por minuto | #23 |
| 0.3 Exportar e importar perfiles | #24 |
| Las preguntas respondidas no se repiten al retomar la práctica | #25 |
| 2.1 Especificación de eventos y métricas | #26 |
| 2.2 Módulo de eventos | #27 |
| 2.3 Registrar apoyos y respuestas | #28 |
| 2.4 Informe de lecturas | #29 |
| Práctica sin bloqueos (la app sugiere, quien lee decide) | #32 |
| Reconocimiento en la tableta (Vosk) | #33 |
| 4.4 Pistas graduadas: sílabas antes que audio (`hipótesis`, sin evaluar) | #34 |
| Estilo de campamento de lectura: colores de día y noche, iconos propios y Nunito (`diseño`) | #35 |
| Mascotas en lugar de los avatares, elegidas por quien juega (`diseño`) | #36 |
| Inicio con sendero de campamento, panel y «Seguir» (`diseño`) | PR #37 |
| Lectura y preguntas con panel al lado y respuestas con ✓ y ✕ (`diseño`) | PR #38 |
| Mundos por historias terminadas; sin estrellas, monedas, nivel, racha ni misiones (`diseño`) | PR #39 |
| Biblioteca de 12 cuentos ilustrados; terminar de leer abre otro (`hipótesis`, sin evaluar) | PR #40 |
| Tres cuentos más, de StoryWeaver (15 en total) | PR #41 |
| Siete cuentos más, de StoryWeaver (22 en total) y arreglo de la letra grande | PR #42 |
| Cuentos con voz expresiva (Gemini) y música de fondo: piloto con «El pajarito astuto»; probado en la tableta | PR #43 |
| Los 22 cuentos con voz expresiva | PR #44 |
| 4.5 Repaso de palabras que avanza: fechas, frase, sílabas y decisión de quien lee (`hipótesis`, sin evaluar) | PR #45 |
| Segundo intento antes de mostrar la respuesta, con pista o vuelta al texto (`diseño`) | PR #46 |
| Palabras clave antes de leer, solo en la Isla del Tesoro (`hipótesis`, sin evaluar; principio general en `docs/01`) | PR #47 |
| «Lectura de hoy»: repasar, leer y responder, con una pregunta de autorregulación (`hipótesis`, sin evaluar) | PR #48 |
| Minilecciones de decodificación, activadas por el adulto (`hipótesis`, sin evaluar) | PR #49 |
| Historias largas con voz expresiva (secciones y frases) | PR #50 |
| Sendero con voz expresiva (secciones y frases) | PR #51 |
| Inglés de los 22 cuentos con voz expresiva | PR #52 |
| Botón «Oír» en preguntas de comprensión y vocabulario (`decisión de diseño`) | PR #53 |

Decisiones tomadas: reiniciar el contador de aciertos (se aparta el anterior), apagar el cronómetro también en los perfiles existentes, permitir volver al texto (salvo en ortografía), que texto fácil y pista se pidan, quitar las palabras por minuto de las pantallas y exportar los perfiles sin cifrar, con aviso.

En la tableta solo se han probado los cuentos con voz expresiva y música (PR #43 y #44). El resto, incluido todo lo posterior al PR #44, sigue sin probar (`docs/11-prueba-en-tableta.md`).

## Fase 0 — Red de seguridad

| # | Entrega | Cubre | Criterio de aceptación | Tipo | Tam. |
|---|---|---|---|---|---|
| 0.1 | Ejecutar pruebas en cada PR y publicar solo si pasan y `index.html` está al día | §6 | Una prueba rota o un `src/` sin reconstruir se ve en el PR y detiene el despliegue | técnico | S |
| 0.2 | No sobrescribir datos ilegibles y avisar si no se puede guardar | R-04, D-01, D-02, D-03 | El contenido dañado o de versión desconocida queda copiado; el adulto ve un aviso | técnico | M |
| 0.3 | Exportar e importar perfiles desde la zona de padres. **Decisión:** el archivo lleva nombres y progreso infantil | D-05 | Exportar, borrar todo e importar deja el mismo estado; un archivo inválido no cambia nada | diseño (`docs/03`) | M |

## Fase 1 — Correcciones que no dependen del reconocimiento

| # | Entrega | Cubre | Criterio de aceptación | Tipo | Tam. | Decisión (propuesta) |
|---|---|---|---|---|---|---|
| 1.1 | La tarjeta de vocabulario no revela la respuesta | R-06 | Antes de responder, la tarjeta no muestra la opción correcta | diseño | S | **Sí:** antes, solo oír la palabra; después, la definición |
| 1.2 | Informe honesto: «predecir» fuera de aciertos; «datos insuficientes» en vez de 0 % o elogios sin datos; totales que cuadran al salir a medias | R-11 (en parte), §5 | Sin respuestas no hay porcentaje ni recomendación; salir a medias no descuadra los totales | diseño (`docs/04`) | S | **Sí:** lo guardado es agregado y no permite separar predicciones antiguas; seguir mezclado o reiniciar ese contador (propuesta: reiniciarlo) |
| 1.3 | Cronómetro desactivado por defecto | R-08 | Perfil nuevo sin cronómetro ni comodines | diseño | S | **Sí:** ¿apagarlo también en los perfiles existentes? |
| 1.4 | Sin estrellas en «¿Quién juega?» | R-09 | La pantalla muestra avatar y nombre | diseño (`docs/02` §5) | S | No |
| 1.5 | Poder volver al texto durante las preguntas | §4 | El texto se abre desde la pregunta sin perder el avance | diseño | S | **Sí:** permitirlo y registrarlo como apoyo cuando exista la fase 2 |
| 1.6 | La dificultad no cambia por una sola respuesta | R-10 | Un fallo aislado no activa texto fácil ni pistas | diseño (`docs/03`, MVP-3) | S | **Sí:** la alternativa es que solo cambie si el niño o el adulto lo piden |
| 1.7 | Zoom permitido, `lang` según el perfil, foco y avisos accesibles | A-01 a A-03 | Comprobación con teclado y lector de pantalla | técnico | S | No |
| 1.8 | Aviso al adulto sobre dónde se procesa la voz | V-09 | La zona de padres lo explica sin prometer lo que no se ha verificado | diseño | S | No |
| 1.9 | Semana y fechas correctas | R-13, R-14 | Pruebas con sábado, domingo y cambio de año | técnico | S | No |
| 1.10 | «Oír la frase» detiene el micrófono activo | V-08 | Al pulsarlo mientras escucha, el intento se cancela | técnico | S | No |
| 1.11 | No mostrar palabras por minuto a quien lee | §5 | La pantalla de resultado no muestra WPM | `evidencia` (§3: fluidez no es solo velocidad) | S | **Sí** |
| 1.12 | Quitar o marcar como no fiable el WPM del informe, hasta que 2.1 defina una medida | §5 | El informe no presenta WPM como medida de progreso | diseño (`docs/04` §3) | S | **Sí:** el informe con WPM se pidió en el diseño de la práctica (propuesta: quitarlo) |
| 1.13 | No perder la pausa guardada al terminar otra historia; salir con ✕ conserva el avance | D-07 | Ambos casos se pueden reanudar | técnico | S | No |

## Fase 2 — Saber qué se mide

**Decisión:** toda la fase necesita aprobación, porque define datos personales y arquitectura.

| # | Entrega | Cubre | Criterio de aceptación | Tipo | Tam. |
|---|---|---|---|---|---|
| 2.1 | Especificación de eventos y métricas (documento, sin código) | D-06, §5 | Define palabra evaluable, cada intervalo de tiempo, niveles de apoyo, fuente (voz, adulto, respuesta cerrada) y «no determinado» | diseño (`docs/04`) | M |
| 2.2 | Módulo puro de eventos, versionado y aditivo | D-04, D-06, R-05 | Datos anteriores siguen cargando; cada métrica se puede recalcular desde eventos | técnico | L |
| 2.3 | Registrar apoyos y respuestas, sin juzgar la voz | §5 | Se distingue lectura independiente, con audio, con texto fácil y con adulto | diseño (`docs/03`, MVP-1) | M |
| 2.4 | Informe por tendencias, con revisión y corrección de una sesión | MVP-1 | Sin diagnósticos ni comparación; el adulto puede anular una observación | `diseño` | M |

## Puerta — Prueba en la tableta (Fire HD 10 Kids)

**No bloquea** las fases 0, 1 y 2 (salvo los campos de voz) ni las entregas de la fase 4 que no usan la voz. **Bloquea** la fase 3 y cualquier palabra, habilidad, métrica o recomendación que salga de lo que la app «oyó».

Hacer varias sesiones cortas, con un adulto anotando lo que de verdad se leyó:

| Qué observar | Cómo | Hallazgo |
|---|---|---|
| Palabras bien leídas marcadas como dudosas | contar sobre el total leído | V-06, R-07 |
| Errores, adivinanzas u omisiones aceptados | anotar cuáles (cortas, terminaciones) | V-03, V-04 |
| Corte al hacer pausas | leer a ritmo natural | V-07 |
| «Oír la frase» detiene la escucha (tras 1.10) | pulsar mientras escucha | V-08 |
| Botón del adulto tras dos silencios; recuperación tras un fallo | provocar ambos | PR #6 |
| Funcionamiento sin internet | modo avión | V-09 |

Las voces grabadas no deben guardarse ni compartirse; basta con las notas.

## Fase 3 — Ajustar el reconocimiento (según la prueba)

| # | Entrega posible | Cubre | Tipo |
|---|---|---|---|
| 3.1 | Tratar palabras cortas que cambian el sentido («no», «sí») | V-03 | hipótesis |
| 3.2 | Revisar la tolerancia a terminaciones | V-04 | hipótesis |
| 3.3 | Lectura con pausas sin cortes | V-07 | hipótesis |
| 3.4 | Estado «no determinado» en vez de marcar dudoso | V-06 | diseño (`docs/04` §4) |

Si el reconocimiento no resulta fiable, la práctica se queda como **lectura en eco con confirmación del adulto** y no se usa la voz para medir. Es un resultado válido.

## Fase 4 — Práctica con propósito (MVP-2)

**Decisión:** toda la fase cambia el modelo pedagógico y necesita aprobación. Mientras no pase la puerta, las palabras para 4.5 las marca quien lee o el adulto, no el reconocedor. En 4.4 (decidido el 2026-12-22) el reconocedor solo propone palabras, y únicamente las que quien lee toca quedan como ayuda.

| # | Entrega | Criterio de aceptación | Tipo | Depende de |
|---|---|---|---|---|
| 4.0 | Contrastar con las fuentes las referencias que se vayan a usar | Cada etiqueta `evidencia` tiene la referencia comprobada y sus límites | técnico | — |
| 4.1 | Metadatos de contenido y revisión humana | Cada actividad declara habilidad y respuesta esperada con evidencia del texto | diseño (`docs/02` §6) | — |
| 4.2 | Preguntas literales e inferenciales identificadas | El informe las separa | diseño (`docs/02`) | 4.1, 2.2 |
| 4.3 | Relectura con propósito | Cada relectura dice para qué | `evidencia` (§3: puede formar parte, sin garantía para un formato concreto) | — |
| 4.4 | Pistas graduadas para palabras | Sílabas → audio; la solución no aparece primero | hipótesis | marcado manual, o la puerta |
| 4.5 | Reaparición espaciada configurable | La palabra vuelve en otro contexto y sesión; se registra el resultado (hecho) | hipótesis | 2.2; marcado manual, o la puerta |
| 4.6 | Orden de la práctica por algo más que longitud | No abre primero el nivel más alto | diseño (V-10) | 4.1 |

## Fase 5 — Recomendar y evaluar (MVP-3)

**Decisión:** toda la fase necesita aprobación. Las habilidades observadas por voz (precisión, fluidez) esperan a la puerta; hasta entonces se muestran como «sin datos».

| # | Entrega | Criterio de aceptación | Depende de |
|---|---|---|---|
| 5.1 | Estados por habilidad | De `not_observed` a `needs_more_evidence`; nunca «dominado» por una respuesta | fase 2 |
| 5.2 | Recomendaciones explicables | Dicen qué observación las motivó; el adulto acepta, pospone o descarta | 5.1 |
| 5.3 | Retención y transferencia | Medida con textos no practicados, tras un intervalo | 4.1, 2.2 |

Sin umbrales fijos como verdad: los que se propongan serán hipótesis configurables.

## Decisiones pendientes

| Decisión | Afecta a | Propuesta |
|---|---|---|
| Sin reconocimiento, ¿la confirmación del adulto debe desbloquear historias? | práctica | Sí, sin contarlo en métricas, si se usa un dispositivo sin reconocimiento |
| Términos de los audios de `edge-tts`: ¿se mantienen o se cambia de proveedor? | publicación | Mantenerlos para uso familiar; decidir antes de promocionar la app |
| Términos de la API de Gemini (excluyen apps dirigidas a menores): ¿se mantienen sus audios? | publicación | Igual que el anterior |

Resuelta (2026-12-23): estrellas, monedas, rachas y sorpresas (R-12) se quitan; los mundos se abren por historias terminadas.

Resuelta: la meta principal es la **fluidez amplia** (`docs/02`), con el ritmo solo como contexto; sustituye a la meta de velocidad de `BACKLOG.md`.

## Fuera de alcance

Diagnóstico, comparación entre perfiles, generación de historias con IA sin revisión, migración de framework o almacenamiento, servicios externos para voz o datos.

## Siguiente paso propuesto

Probar en la Fire HD 10 Kids lo publicado, con la hoja de `docs/11-prueba-en-tableta.md`, durante unos días y sin añadir funciones. Según el resultado: fase 3 (reconocimiento) o el resto de la fase 4 (4.0 a 4.3 y 4.6, que necesitan aprobación).

**Cambio de dispositivo (2026-12-22):** el dispositivo objetivo es la Fire, no el iPad. Silk no reconoce voz, así que se usa Vosk dentro de la página (`docs/10-adr-reconocimiento.md`).
