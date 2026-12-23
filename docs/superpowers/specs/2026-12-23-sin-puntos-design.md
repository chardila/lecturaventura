# Avanzar leyendo: sin estrellas, monedas ni rachas

**Estado:** APROBADO (2026-12-23) · **Fecha:** 2026-12-23 · **Etiqueta:** `diseño`

## Intención

No se ve que las estrellas, las monedas y las rachas aporten, ni educativa ni filosóficamente, y las monedas ni siquiera se pueden gastar. El avance pasa a medirse solo en historias terminadas. Resuelve la decisión pendiente R-12 de `docs/08-roadmap.md`.

No se afirma que quitarlas mejore la lectura ni la motivación: es una decisión de diseño.

## Metas

- Lo que se ve avanzar es lo que se ha leído.
- Ningún perfil pierde un mundo, una historia o una insignia que ya tenía.
- Se puede volver a la versión anterior sin perder datos.

## No metas

- No cambian las preguntas, el registro de lectura, las historias ni la práctica en voz alta.
- No cambian cronómetro y comodines (apagados por defecto), sonidos ni confeti al terminar.
- No se añaden premios nuevos en lugar de los que se van.

## Antimetas

- Otra presión con distinto nombre: nada de «te faltan X» destacado.
- Que alguien abra la app y encuentre cerrado algo que tenía abierto.

## Enfoques

| | Qué hace | Coste |
|---|---|---|
| A | Quitar solo las monedas. | Mínimo; siguen la racha, el azar y repetir una historia para abrir mundos. |
| **B (elegido)** | Quitar la economía y abrir mundos por historias distintas. | Cambia reglas y varias pantallas. |
| C | Quitar también insignias y cuenta semanal, con todo abierto. | El sendero pierde la sensación de recorrido. |

## Qué se va y qué se queda

**Se van:** monedas, estrellas (incluida la calificación de 1 a 3 del final), nivel, racha, sorpresa al azar y misiones del día. Dejan de verse en el inicio, la barra superior, las listas de historias, el final de cada historia (también el de la práctica en voz alta) y la zona de padres.

**Se quedan:** el sendero, la mascota, las insignias, la cuenta semanal de historias, los aciertos de cada historia y el informe de adultos.

## Abrir mundos

Cada mundo corto pide **2 historias distintas** terminadas más que el anterior:

| Mundo | 1.º | 2.º | 3.º | 4.º | 5.º |
|---|---|---|---|---|---|
| Historias terminadas | 0 | 2 | 4 | 6 | 8 |

- Cuentan las historias cortas, las largas y las de la práctica en voz alta, en cualquier idioma, **aunque el perfil ya no las vea** por su idioma o por «Historias que ve este jugador»: cambiar un ajuste no cierra mundos. Releer una no suma para abrir mundos (sí para la cuenta semanal, como hoy).
- **Nada se cierra:** también sigue abierto todo mundo cuyas estrellas guardadas alcancen lo que pedía antes (0, 6, 14, 22 y 30).
- Las series largas siguen abriéndose historia por historia, como hoy.
- «Seguir» sigue la misma regla de hoy sobre los mundos abiertos.

## Pantallas

```
Panel del inicio              Final de una historia
┌──────────────────┐          ┌───────────────────────┐
│ 🦊 Ana           │          │        mundo          │
│ Esta semana 3/5  │          │  🦊 ¡Completada!      │
│ [ Seguir ]       │          │  Respuestas: 4 de 5   │
│ [ botones… ]     │          │  (insignia, si nueva) │
└──────────────────┘          │  [ Volver al mapa ]   │
                              └───────────────────────┘
```

- **Mundo cerrado:** candado y «Con {n} historias»; al tocarlo, «Aún cerrado. Se abre al terminar {n} historias.» (`{n}` es el total que pide), en `es` y `en`.
- **Historias terminadas:** ✓ en lugar de la estrella, también en la lista de la práctica en voz alta.
- **Final:** mascota, aciertos (si hubo preguntas con respuesta), y la insignia y el mundo nuevo si los hay. La insignia sale solo la primera vez que se termina una historia de ese mundo. La práctica conserva su botón de repaso.
- **Zona de padres:** sin estrellas, monedas, racha ni nivel en la lista de perfiles, el informe y las últimas aventuras.

## Datos

- Estrellas, monedas, nivel y racha guardados **no se borran**; dejan de sumar y de mostrarse. Sin cambio de versión del formato; exportar e importar siguen igual.
- La fecha de la última lectura se sigue guardando: la usa la cuenta semanal.
- Lo que la versión nueva guarde no debe hacer que la anterior muestre datos rotos.

## Evidencia

La revisión del proyecto (`docs/01-evidence-review.md`) ya dice que puntos y gamificación no equivalen a enseñanza de lectura. Para revisión, **leídos solo en resumen**:

- Deci, Koestner y Ryan (1999), recompensas extrínsecas y motivación intrínseca: https://pubmed.ncbi.nlm.nih.gov/10589297/ (no estudia puntos en una app).
- Marinak y Gambrell (2008), premios ajenos a la lectura en tercer grado: https://drum.lib.umd.edu/handle/1903/1969 (enlace a la disertación con el mismo diseño).

## Cómo se comprueba

- Pruebas de la regla de apertura: 0, 1, 2 y 8 historias; repetida; perfil con estrellas antiguas y sin historias suficientes; historias largas terminadas y luego «solo cortas».
- Prueba de que al abrirse un mundo se anuncia.
- Prueba de que ninguna pantalla muestra estrellas como premio, monedas, nivel ni racha.
- En el navegador, en ambas orientaciones: inicio, mundo cerrado, final de historia (nueva y repetida), «¿Quién juega?» y zona de padres.
- Probar en la Fire.

## Decisiones de quien diseña, para revisar

- El ritmo de 2 historias por mundo (el último se abre con 8; hoy tarda entre unas 10 y 30).
- El mundo cerrado dice cuántas historias pide en total, no cuántas faltan.
- La insignia sale solo la primera vez en cada mundo (hoy se repite con cada historia nueva).
- Releer sigue contando para la semana.
- Las estrellas que solo adornan («¿Sabías que…?», pausa y repaso de la práctica) cambian de icono, para que no parezcan premios.
- No se muestra un total de historias leídas: la cuenta semanal y el sendero bastan.

## Queda a quien construya

Organización del código, disposición exacta del panel sin las misiones y del final de historia.

## Riesgos aceptados

- Quienes juegan pueden echar de menos las estrellas.
- Si se vuelve a la versión anterior, no se pierden datos, pero un mundo abierto con la regla nueva puede verse cerrado allí.
- El contenido sigue hablando de tesoros y monedas de oro dentro de las historias e insignias; no se toca.
