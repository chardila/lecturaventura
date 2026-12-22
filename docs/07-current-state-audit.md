# 07 — Auditoría del estado actual

**Fecha:** 22 de diciembre de 2026 · **Commit auditado:** `eefdb1d` (rama `main`) · **Alcance:** diagnóstico. No se modificó código ni se instaló nada.

> **Actualización (22 de diciembre de 2026):** el PR #5 limitó lo que publica el sitio a la app (R-01). El resto de los hallazgos corresponde al commit auditado, salvo lo que indican las notas siguientes.
>
> **Arreglo del micrófono (PR #6, publicado):** V-01, V-02, R-02 y R-03 corregidos; 82/82 pruebas y comprobación en Chrome con reconocedor simulado, sin probar en iPad. Un fallo técnico muestra el botón de adulto enseguida; un silencio, al segundo intento seguido (decisión de diseño). Sigue abierto que «Siguiente con adulto» infla WPM, fluidez y desbloqueo (§5), y no se cubre un reconocedor que arranque y nunca termine **[H]**.
>
> **«Ya la leímos» (PR #7, publicado):** las frases avanzadas así ya no suman palabras ni tiempo, y pesan en contra para la fluidez y el desbloqueo en la práctica (mismo umbral del 20 %). Sin frases escuchadas se muestra «—» en vez de 0. Corrige esa parte de §5 (palabras por minuto y lectura fluida). Siguen igual la latencia incluida en el WPM, el modo de lectura estándar y las sesiones ya guardadas. En dispositivos sin reconocimiento la práctica ya no desbloquea historias.

## Cómo leer este documento

| Etiqueta | Significado |
|---|---|
| **[E]** | Hecho comprobado **ejecutando** (pruebas, scripts en Node, app en Chrome con datos y reconocedor simulados, peticiones HTTP) |
| **[C]** | Hecho comprobado **leyendo el código** |
| **[H]** | Hipótesis: plausible, sin comprobar |
| **[R]** | Recomendación |

Las pruebas en navegador se hicieron sobre una copia de `index.html` en Chrome de escritorio, con `SpeechRecognition` sustituido por uno falso. **No hay ninguna verificación en iPad/Safari, en Fire ni con voz infantil** (ver §10).

Las líneas de `src/app.js` y demás corresponden al commit auditado. `index.html` coincide byte a byte con lo que genera `build.sh` **[E]**.

## 0. Resumen

La base es sana para evolucionar: sitio estático pequeño, lógica pura separada y probada, perfiles aislados, audio pregenerado completo. No hay motivo para reescribir ni migrar.

Lo que impide construir encima, por orden:

1. **El sitio publicaba documentación interna además de la app** (R-01). Resuelto en el PR #5.
2. **La práctica en voz alta puede quedarse sin salida** ante ciertos errores del micrófono (R-02, R-03).
3. **Las métricas actuales no sirven como línea base**: mezclan definiciones, no registran apoyos y algunas se pueden inflar sin leer (§5).
4. Varias decisiones actuales contradicen el marco de `docs/01`–`05` (§8).

---

## 1. Arquitectura actual

**Stack [C]:** HTML/CSS/JS sin framework ni dependencias. `build.sh` concatena `src/` en un único `index.html` (≈294 KB). Pruebas con `node:test`. Despliegue en GitHub Pages (`.github/workflows/`), con dominio propio.

| Módulo | Responsabilidad | Pureza |
|---|---|---|
| `src/shell.html`, `src/styles.css` | 7 pantallas vacías, hoja inferior, toast; temas y modos de letra | — |
| `src/content.js` | textos de interfaz es/en, mundos, historias, insignias (`BADGES`), «descubrir» | datos |
| `src/stories-long.js` | 6 historias largas en dos series | datos |
| `src/app.js` (≈1630 líneas) | estado, navegación, sesión, tareas, práctica, informe, zona de padres, audio, eventos | DOM |
| `src/practice.js` | frases, alineación, WPM, palabras difíciles, desbloqueo, sílabas | pura |
| `src/recognizer.js` | envoltorio de Web Speech API | navegador |
| `src/profiles.js` | perfiles y persistencia (serialización) | pura |
| `src/library.js`, `src/tasks.js`, `src/voice.js` | visibilidad de historias, barajado, claves de audio | puras |
| `tools/generar-voces.js` | genera MP3 con `edge-tts` | herramienta |
| `spike/`, `legacy/` | prueba de voz descartable y original en alemán | no forman parte de la app |

**Patrón [C]:** un objeto `state` (copia plana del perfil activo, `Profiles.toState`) y un objeto `session` efímero; funciones `render*()` que reescriben `innerHTML`; un único listener delegado (`app.js:1517`).

**Frente a los dominios de `docs/05`:** *Profiles*, *Content* y *Audio* están razonablemente delimitados. *Reading activities*, *Assessment*, *Learning model* y *Reporting* están mezclados dentro de `app.js`: el cálculo de métricas ocurre en los manejadores de interfaz (`answer`, `nextSection`, `finishSession`).

---

## 2. Inventario de funcionalidades

| Funcionalidad | Dónde | Estado observado |
|---|---|---|
| «¿Quién juega?» y hasta 8 perfiles | `renderProfiles` `app.js:172`, `enterProfile` `:189` | Funciona **[E]** |
| Zona de padres con candado, alta/edición/borrado | `parentAction` `app.js:1205`, `Profiles.makeLock` | Lógica probada; interfaz no recorrida |
| Mapa, misiones, racha, meta semanal | `renderHome` `app.js:210` | Ver R-12, R-13 |
| 5 mundos / 15 historias cortas + 6 largas (es/en) | `content.js`, `stories-long.js` | 21 historias, 62 secciones, 121 tareas **[E]** |
| Lectura por secciones, texto fácil, «Escuchar» | `renderSection` `app.js:368`, `useEasy` `:360` | 31 secciones con versión fácil **[E]** |
| Tareas de opción múltiple (10 tipos) | `renderTask` `:425`, `answer` `:544`, `renderDetector` `:483` | Ver §5 y §8 |
| Vocabulario tocable en el texto | `markVocab` `app.js:403`, `vocabSheet` `:1357` | Revela la respuesta (R-06) |
| Cronómetro y comodines | `startTimer` `app.js:339` | **Activado por defecto** **[E]** |
| Práctica en voz alta (es) | `app.js:687–1012`, `practice.js`, `recognizer.js` | Con reconocedor falso se ejecutó: aceptar una frase, avanzar con adulto, errores y cierre **[E]**; releer, modelar, pausar/reanudar y repaso solo **[C]**. Ver §4 |
| Repaso de palabras con ayuda | `startReview` `app.js:953` | No registra resultados **[C]** |
| Informe de adultos | `parentSheet` `app.js:1262` | Ver §5 |
| Voces pregeneradas y descarga offline | `speak` `app.js:1475`, `downloadVoices` `:1075` | 2133 clips esperados, 0 faltantes, ≈61 MB **[E]** |
| Recompensas: estrellas, monedas, nivel, insignias, sorpresa aleatoria | `finishSession` `app.js:609`, `maybeSurprise` `:586` | **[C]** |

### Qué conservar

- **Lógica pura con pruebas** (`practice`, `profiles`, `library`, `tasks`, `voice`): es el lugar natural para la nueva capa de eventos y métricas.
- **Aislamiento por perfil**, avatares sin datos reales obligatorios, almacenamiento solo local.
- **Corrección suave** releer → modelar → repetir, sin mensajes de error agresivos (`onPracticeResult` `app.js:851`).
- **Contenido declarativo bilingüe**, escrito para español, con pruebas de longitud, frases y tono para las historias largas.
- **Audio pregenerado con respaldo** a la voz del navegador y prueba de cobertura (`tests/voice-coverage.test.js`).
- **Degradación** sin reconocimiento («Siguiente con un adulto») y ajuste para quitar el cronómetro.
- Barajado de opciones (`Tasks.shuffleOptions`), `prefers-reduced-motion`, foco visible.

---

## 3. Modelo de datos y persistencia

**Almacén [C]:** `localStorage["lecturaventura.save.v2"]` (`profiles.js`).

```
{ version: 2, lastLang,
  profiles: [ { id, name, avatar, lang, theme, readScale, readFont, sound, timers, stories,
    game: { coins, stars, level, xp, streak, lastPlayed, badges, finished,
            stats: { sessions, correct, answered, words, seconds, byType{comprehension,spelling,vocab}{c,n} },
            history[≤12]{ date, world, title, correct, answered, stars, seconds, mode },
            mission, week,
            practice: { sessions[≤60]{date,storyId,words,ms,wpm,helped,rereads},
                        difficult{palabra: n}, fluentDone[], resume } } } ] }
```

Además, el caché `voces-v1` (Cache API) con audios y manifiesto. No hay service worker **[C]**.

| ID | Hallazgo | Evidencia |
|---|---|---|
| D-01 | Un JSON corrupto se convierte en almacén vacío; el siguiente guardado (`persistStore` `app.js:88`) lo sobrescribe sin copia ni aviso. | `Profiles.parseStore` `profiles.js:61` **[E]** (vacío) **[C]** (sobrescritura) |
| D-02 | `version` no se comprueba al leer: un almacén `version: 99` se trata como v2. No hay mecanismo de migración. | `parseStore` **[E]** |
| D-03 | Los errores de escritura (cuota, modo privado) se silencian. | `persistStore` **[C]** |
| D-04 | `game` se completa solo en el primer nivel (`Object.assign`); campos anidados nuevos necesitan parches como `ensureStats`/`ensurePractice`. | `profiles.js:43`, `app.js:75`, `:697` **[C]** |
| D-05 | No hay exportar/importar. `docs/03` pide exportación y borrado; solo existe borrado. | API de `profiles.js` (`deleteProfile`, `resetProgress`), `renderParentsHome` `app.js:1128` **[C]** |
| D-06 | No existen `sessionId`, marcas de tiempo completas, `contentVersion`, intentos, nivel de apoyo, fuente del reconocimiento ni confianza (`docs/04` §2). Solo agregados y fecha sin hora. | `finishSession` `app.js:626`, `finishPracticeBookkeeping` `:940` **[C]** |
| D-07 | La pausa guardada es única: terminar **cualquier** práctica la borra (`p.resume = null`), y salir con ✕ no guarda nada de la práctica. | `savePracticePause` `app.js:927`, `finishPracticeBookkeeping` `:949`, `quit` `:1597` **[C]** |

---

## 4. Flujo de lectura y reconocimiento de voz

### Lectura estándar

`startSession` → `renderSection` (texto) → `toTasks` → `renderTask`/`answer` → `nextSection` → `finishSession`.

- El texto **no está visible durante las preguntas** ni hay forma de volver a él (`renderTask` `app.js:425`) **[E]**. Las preguntas miden a la vez comprensión y recuerdo.
- Al fallar se muestra la respuesta correcta; no hay segundo intento (`answer` `app.js:569`) **[C]**.
- El texto fácil y las pistas se activan cuando `adapt < 0`. Cada acierto suma (hasta +2) y cada fallo resta, así que **un solo fallo basta si el saldo está en 0** (p. ej. al empezar); tras un acierto hacen falta dos. El paso a `adapt = -1` con un fallo es **[E]**; sus efectos en texto y pistas, **[C]** (`useEasy` `app.js:360`, `renderTask` `:435`).

### Práctica en voz alta

```
startPractice → splitSentences → renderPracticeSentence
  → practiceListen → Recognizer.create({lang:"es-CO"}) (interim → lightWords)
  → onPracticeResult → alignReading → decideNext: again | accept | reread | model
  → completeSentence → (pausa a los 10 min) → preguntas → finishPracticeBookkeeping → repaso
```

| ID | Hallazgo | Evidencia |
|---|---|---|
| V-01 | **Corregido y publicado (PR #6).** **Bucle sin salida:** con error `network` (u otro distinto de `not-allowed`) se muestra «No te escuché» indefinidamente, con «Siguiente» y el botón de adulto ocultos. Solo queda salir con ✕ y se pierde la práctica. | `practiceListen` `app.js:828`, `:789` **[E]** |
| V-02 | **Corregido y publicado (PR #6).** **Micrófono bloqueado:** si `rec.start()` lanza, se llama `onError` pero nunca `onEnd`; `session.rec` queda asignado y los siguientes toques no hacen nada («Te escucho…» permanente). | `recognizer.js:49–52`, `app.js:812` **[E]** (simulado) |
| V-03 | Toda palabra de **≤2 letras se da por leída** si se oyó algo: omitir «No» en «No quiero ir» se acepta, y cambia el significado. | `alignReading` `practice.js:61` **[E]** |
| V-04 | Palabras de ≥7 letras toleran una letra de diferencia: «caminaba» por «caminaban» se acepta. Es el tipo de aproximación que la práctica quiere frenar. | `sameWord` `practice.js:56` **[E]** |
| V-05 | Las palabras añadidas se ignoran; «está»/«esta» y «papá»/«papa» son equivalentes. Lo último es coherente con ser permisivo, pero impide observar acentuación. | `alignReading` **[E]** |
| V-06 | No se usa `confidence` ni existe el resultado «no determinado» con texto parcial: todo lo no alineado se marca como dudoso (`docs/04` §4). | `recognizer.js:28–36`, `app.js:837` **[C]** |
| V-07 | `continuous = false`: el motor podría cortar tras una pausa a quien lee despacio y marcar el resto como dudoso. **Crítico de probar en el dispositivo real.** | `recognizer.js:26` **[C]** / efecto **[H]** |
| V-08 | «Oír la frase» no detiene el micrófono activo; el reconocedor podría oír el audio modelo y aceptarlo como lectura. | `app.js:1583` **[C]** / efecto **[H]** |
| V-09 | La app no graba ni envía audio, pero el procesamiento depende del navegador, que puede usar servidores externos. No se fuerza reconocimiento en el dispositivo ni se informa al adulto. El funcionamiento sin internet en iPad consta solo en `BACKLOG.md`; no lo verifiqué. | `recognizer.js:1–2`, `:21–27` **[C]** / **[H]** |
| V-10 | La práctica ordena solo por número de palabras: abre primero historias de mundos aún bloqueados en el mapa (p. ej. `desert-1`, nivel 3) y `mili-2` antes que `mili-1`. Saltarse el orden de serie es decisión explícita del plan de historias largas; el efecto de abrir nivel 3 primero no parece intencional **[H]**. | `orderStoriesByWords` `practice.js:133` **[E]** |

### Texto a voz

`speak()` busca el clip por hash (`Voice.resolve`), usa caché o red y cae a `speechSynthesis`. La prueba de cobertura pasa **[E]**. Reproducción real en iPad, Fire y modo sin conexión: no verificadas. Sin service worker, la propia página no tiene garantía de abrir sin red (el `README.md` raíz ya lo advierte, aunque su primera línea dice «funciona sin internet»).

**Términos [C]:** el diseño de voces reconoce que `edge-tts` es una zona gris para redistribuir audio, y el sitio es público.

---

## 5. Métricas actuales y su validez

| Métrica | Cómo se calcula realmente | Problemas | ¿Sirve como línea base? |
|---|---|---|---|
| **Palabras por minuto** (`finishPracticeBookkeeping` `app.js:937`, `wordsPerMinute`) | palabras de frases completadas / tiempo desde tocar 🎤 hasta `onend`, solo cuando se oyó algo | Incluye latencia y silencio; la relectura suma tiempo y las palabras cuentan una vez; excluye modelado; **«Siguiente con adulto» suma palabras sin tiempo**. Con una frase escuchada en ~1 s y el resto con adulto: **6773 wpm** **[E]** | **No** |
| **Palabras leídas** (`nextSection` `app.js:599`) | todas las palabras del texto normal de la sección al avanzar | Cuenta aunque se pulse Siguiente sin leer o se mostrara el texto fácil (más corto) **[C]** | No |
| **Tiempo de lectura** (`finishSession` `app.js:611`) | tres definiciones según modo: ticks del cronómetro, reloj de pared, o `readMs` | Incluye tareas e inactividad; se suman en un mismo total **[C]** | No |
| **% respuestas correctas** (`parentSheet` `app.js:1265`) | `correct/answered` de sesiones terminadas | `predict` (11 tareas) **siempre cuenta como acierto** (`answer` `:552`); sin datos muestra **0 %** en vez de «datos insuficientes» **[E]** | No |
| **Comprensión** (`taskCategory` `app.js:70`) | `quiz`, `predict`, `retell` | Incluye predicciones; `retell` («Cuéntalo») es selección múltiple, no recuento; no distingue literal de inferencial **[C]** | Parcial: solo `quiz`, y con apoyo desconocido |
| **Ortografía / Vocabulario** | 4 / 2 tipos de tarea | Vocabulario contaminado por R-06 **[C]** (conteo en español 20/22 **[E]**); no se registra si hubo pista o texto fácil | No |
| **Totales por habilidad** (`answer` `:556`) | se incrementan en cada respuesta | Al salir a medias y cambiar de jugador persisten, pero `answered`/`correct` no: totales que no cuadran **[E]** | No |
| **Palabras con ayuda** (`helped`, `difficult`) | solo palabras **modeladas** | Ignora las corregidas al releer; se pierden si se sale; `difficult` nunca decrece; el informe no muestra las palabras; `rereads` se guarda pero no se muestra **[C]** | Parcial |
| **Lectura fluida** (`isFluent` `practice.js:122`) | `helped/words ≤ 0,2` | Avanzar todo con «adulto» da `helped = 0` → «fluida» y **desbloquea historias** **[E]** | No |
| **Estrellas** (`finishSession` `:615`) | 1–3 según tasa de acierto + azar | Mínimo 1 siempre; incluyen sorpresas aleatorias | Es engagement, no aprendizaje |

Otros **[C]**:
- **No se registran apoyos**: «Escuchar», «Oír la frase», texto fácil, pista automática, consulta de vocabulario ni avance con adulto. No se puede separar lectura independiente de lectura apoyada.
- El WPM se muestra también a quien lee, en la pantalla de resultado (`app.js:666`).
- El repaso usa las 3 palabras difíciles **acumuladas**, no «las de hoy» como pide el diseño (`startReview` `app.js:955`).

---

## 6. Cobertura de pruebas

`node --test tests/*.test.js`: **79/79 pasan** **[E]**.

| Archivo | Líneas cubiertas | Nota |
|---|---|---|
| `library`, `tasks`, `voice`, `profiles` | 100 % | |
| `practice.js` | 99,5 % | las pruebas fijan el comportamiento actual, no su validez pedagógica |
| `recognizer.js` | 45 % | `create()` real (eventos, errores, `stop`) sin probar |
| `generar-voces.js` | 33 % | síntesis no probada (razonable) |
| **`app.js`** | **0 % (ninguna prueba lo carga)** | contiene métricas, sesión, persistencia en uso y manejo de errores del micrófono |

(Medido con `--experimental-test-coverage`; el promedio global que reporta Node excluye `app.js` y no debe citarse.)

Faltan, respecto de `docs/05`: métricas con cronologías conocidas, migración de datos, flujo sin micrófono, accesibilidad, omisiones e inserciones con palabras cortas. El contenido de las historias **cortas** no tiene validación de estructura equivalente a la de las largas. El workflow de Pages **despliega sin ejecutar pruebas ni comprobar que `index.html` esté actualizado** **[C]**. Los planes prevén pruebas manuales en iPad; no encontré registro de sus resultados.

---

## 7. Riesgos técnicos y pedagógicos

### Privacidad y publicación

| ID | Riesgo | Evidencia | Gravedad |
|---|---|---|---|
| **R-01** | **Resuelto para el sitio (PR #5).** El workflow publicaba todo el repositorio (`path: .`), incluida documentación interna de trabajo. Ahora publica solo `index.html` y `audio/`. | `.github/workflows/pages.yml`; tras el despliegue, los documentos y `src/` responden 404 y la app carga **[E]** | Resuelto |

El repositorio es público: no incluir datos personales en documentos, pruebas ni ejemplos.

### Técnicos

| ID | Riesgo | Referencia | Gravedad |
|---|---|---|---|
| R-02 | **Corregido y publicado (PR #6).** Práctica sin salida ante errores del reconocedor (V-01). El `README.md` raíz afirma que, si no se puede escuchar, la app avisa y permite seguir con un adulto. Eso no ocurre si la API existe pero falla. | §4 | Alta |
| R-03 | **Corregido y publicado (PR #6).** Micrófono bloqueado si `start()` lanza (V-02) | §4 | Alta |
| R-04 | Pérdida silenciosa de todos los perfiles (D-01, D-03); sin copia | §3 | Alta |
| R-05 | `app.js` monolítico y sin pruebas: cambiar métricas es propenso a regresiones | §6 | Media |

### Pedagógicos y de producto

| ID | Riesgo | Evidencia | Gravedad |
|---|---|---|---|
| R-06 | Tocar una palabra subrayada muestra **la opción correcta** de la pregunta de vocabulario que viene después. La palabra aparece en el texto en 20 de 22 tareas. | `markVocab` `app.js:410` **[C]**, conteo **[E]** | Alta |
| R-07 | Aceptación de omisiones y aproximaciones (V-03, V-04) puede reforzar la adivinanza; a la vez, el ASR puede marcar lecturas correctas (V-06, V-07). | §4 | Alta |
| R-08 | Cronómetro y comodines activados por defecto, con aviso «¡Casi se acaba el tiempo!». El tiempo asume WPM fijos por nivel. | `app.js:16`, `startTimer` `:345`; `normalizeProfile` `profiles.js:55`, `addProfile` `:104` **[C]**; activo en perfil nuevo **[E]** | Alta |
| R-09 | Las estrellas de todos los perfiles se ven juntas en «¿Quién juega?»: comparación entre quienes comparten el dispositivo. | `app.js:181` **[E]** | Media |
| R-10 | La dificultad puede cambiar por una sola respuesta (con el saldo en 0) | `answer` `app.js:563`, `:572`; `useEasy` `:360` **[C]** / **[E]** (saldo) | Media |
| R-11 | La recomendación usa umbrales fijos (n ≥ 3, 80 %) sobre datos contaminados, no configurables ni explicados; sin problema dice «¡Muy buen rendimiento!» incluso **sin datos**. | `parentSheet` `app.js:1277–1281` **[C]** | Media |
| R-12 | Sorpresa aleatoria (18 % por acierto), rachas, monedas y misiones sin función de aprendizaje declarada | `app.js:586`, `:114` **[C]** | Media |
| R-13 | El identificador de semana va de sábado a viernes (no de lunes a domingo) y cambia también el 1 de enero, así que la meta semanal se reinicia en esos momentos. | `weekKey` `app.js:109` **[E]** (salto de sábado) / **[C]** (1 de enero) | Baja |
| R-14 | Las fechas sin ceros (`2026-1-5`) se interpretan con `new Date()`, que varía según el motor; la racha podría no reiniciarse en Safari. | `app.js:108`, `:119` **[H]** | Baja |

### Accesibilidad

| ID | Hallazgo | Evidencia |
|---|---|---|
| A-01 | El zoom está bloqueado (`maximum-scale=1.0, user-scalable=no`) | `build.sh` **[E]** |
| A-02 | `<html lang="es">` fijo también en perfiles en inglés (lectores de pantalla) | `build.sh` **[E]** |
| A-03 | La hoja inferior no gestiona foco ni rol de diálogo; el toast no usa `aria-live` | `app.js:1259`, `shell.html` **[C]** |
| A-04 | No se auditaron contraste ni teclado de extremo a extremo | — |

---

## 8. Diferencias entre el producto actual y la visión

| Visión (`docs/01`–`05`) | Hoy | Brecha |
|---|---|---|
| Modelo multidimensional de habilidades A–E | 3 contadores (comprensión, ortografía, vocabulario) + WPM | No hay precisión, continuidad, prosodia, inferencia ni autonomía |
| Cada actividad declara habilidad y evidencia | Categoría implícita por tipo de tarea | Sin metadatos por actividad |
| Metadatos de contenido (tipo, complejidad, objetivos, revisión, licencia) | `id`, `level`, `title`, `intro`, a veces `wpm` | Casi todos; una sola etiqueta de nivel |
| Eventos con contexto y nivel de apoyo | Agregados | MVP-1 completo |
| Distinguir independiente / con modelo / con pista | No se registra | MVP-1 |
| Comprensión literal vs. inferencial, respuestas con evidencia textual | Opción múltiple sin clasificar; 11 predicciones; 14 «retell» de selección | MVP-2 |
| Vocabulario en contexto | Existe la tarjeta, pero regala la respuesta | Rediseñar el orden |
| Palabras: pistas graduadas y reaparición espaciada | Modelado inmediato de la palabra entera; repaso de 3 (sílabas → palabra) sin agenda ni registro | MVP-2 |
| Lectura acompañada y relectura con propósito | Audio modelo y una relectura ante fallo | Parcial; buena base |
| Estados `not_observed`…`needs_more_evidence` | Inexistentes; `finished` y `fluentDone` binarios | MVP-3 |
| Recomendaciones explicables, aceptables o descartables | Un consejo genérico | MVP-3 |
| Retención y transferencia | No se mide | Requiere eventos y textos no practicados |
| Revisar y corregir una sesión | No existe | MVP-1 |
| Sin rankings ni recompensas por rapidez | Sin ranking ni premio por velocidad, pero hay estrellas visibles entre perfiles y cronómetro | R-08, R-09 |
| «Datos insuficientes» | Existe en barras por habilidad; no en totales ni recomendación | Parcial |

### Contraste con la documentación

- **`docs/06`** incluye un meta-análisis de precisión lectora (Ripoll y Zevallos, 2023) que **no aparece en `docs/01`**, aunque es el más cercano a la práctica en voz alta.
- **`docs/CLAUDE.md`** vive en `docs/`, no en la raíz: Claude Code no lo carga al iniciar una sesión desde la raíz, solo al trabajar con archivos de `docs/`.
- Al momento de la auditoría, los documentos fundacionales (`docs/01`–`06`, `docs/README.md`, `docs/CLAUDE.md`) no estaban versionados en git.
- **`BACKLOG.md`** fija como meta «velocidad/fluidez»; `docs/01`–`04` piden no reducir fluidez a velocidad. Hay que decidir cuál manda.
- No verifiqué las referencias ni las cifras de `docs/01` y `docs/06` contra las fuentes.
- Los límites «fuera de alcance» de `docs/03` se respetan: no hay diagnóstico, LLM ni ranking explícito.

---

## 9. Recomendaciones priorizadas

Todo lo siguiente es **[R]**. No requiere migrar framework ni almacenamiento, y no propone umbrales nuevos.

### P0 — Antes de cualquier funcionalidad

1. **Publicar solo la app (R-01):** hecho en el PR #5. Mantener los documentos sin datos personales.
2. **Salida garantizada en la práctica (R-02, R-03):** hecho en el PR #6.
3. **Proteger los datos (R-04):** conservar una copia del almacén ilegible antes de sobrescribir y avisar si no se puede guardar.

### P1 — Observar mejor (MVP-1)

4. **Probar el ASR en el iPad real** con lecturas observadas por un adulto, anotando falsos positivos y negativos (V-03, V-04, V-07, V-08). Sin esto no se debe usar el ASR como evidencia.
5. **Definir en un documento corto la semántica de eventos y métricas** (`docs/04` §2) antes de programar: qué es una palabra evaluable, qué intervalo mide cada duración, qué cuenta como apoyo y cómo se marca «no determinado».
6. **Módulo puro de eventos** (junto a `practice.js`), versionado, con migración aditiva y pruebas; registrar apoyos, intentos, fuente (ASR/adulto/respuesta cerrada).
7. **Corregir o dejar de mostrar** métricas inválidas: excluir `predict` de aciertos, separar lo avanzado con adulto (WPM, fluidez y desbloqueo), «datos insuficientes» en vez de 0 %, ocultar WPM a quien lee.
8. **Exportar datos** por perfil (también sirve de respaldo).
9. **Ejecutar las pruebas en CI** antes de desplegar y comprobar que `index.html` esté al día.

### P2 — Alinear la experiencia (antes o junto con MVP-2)

10. Cronómetro desactivado por defecto (decidir qué hacer con perfiles existentes) (R-08).
11. Vocabulario: no mostrar la definición evaluada antes de la pregunta (R-06).
12. Permitir volver al texto durante las preguntas, registrándolo como apoyo.
13. Quitar estrellas de «¿Quién juega?» (R-09) y no cambiar la dificultad por una sola respuesta (R-10).
14. Zoom permitido y `lang` según el perfil (A-01, A-02).

### P3 — Práctica pedagógica y recomendaciones (MVP-2 y MVP-3)

15. Metadatos de contenido y clasificación literal/inferencial, con revisión humana.
16. Pistas graduadas y reaparición espaciada configurable, marcadas como hipótesis de producto.
17. Estados por habilidad y recomendaciones explicables, solo cuando haya eventos fiables.

### Orden sugerido para el roadmap

**P0 (pendiente: R-04) → prueba real del ASR (4) → especificación de métricas (5) → instrumentación (6–9) → ajustes de experiencia (P2) → MVP-2.** Cada paso que toque el modelo pedagógico, los datos personales o la arquitectura debe aprobarse antes, según `docs/CLAUDE.md`.

### Preguntas que debe decidir el propietario

- ¿Fluidez amplia (precisión, continuidad, prosodia) o velocidad como meta principal?
- ¿Es aceptable que el navegador procese la voz fuera del dispositivo si resultara ser así?
- ¿Sigue público el proyecto? De ello dependen los términos de los audios.
- ¿Qué papel tienen estrellas, monedas, rachas y sorpresas?

---

## 10. No verificado

- Cualquier comportamiento en iPad/Safari, Fire/Silk u otro dispositivo real.
- Precisión del reconocimiento con voz infantil, acento colombiano o ruido doméstico.
- Reproducción de audio, desbloqueo de `play()`, descarga y uso sin conexión.
- Calidad pedagógica, lingüística y de respuestas esperadas de las 121 tareas y las historias (no se revisaron una a una).
- Recorrido completo por interfaz de la zona de padres, el candado y las series en inglés.
- Contraste, teclado y lectores de pantalla.
- Las referencias bibliográficas contra sus fuentes originales.
- En ejecución: releer, modelar, pausar/reanudar, repaso y la tarjeta de vocabulario.
