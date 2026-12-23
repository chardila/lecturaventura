# Lectura y preguntas con panel al lado

**Estado:** APROBADO (2026-12-23) · **Fecha:** 2026-12-23 · **Etiqueta:** `diseño` · **Maquetas:** `docs/superpowers/mockups/2026-12-23-lectura.html` (opción A)

## Intención

El inicio ya se ve entero en la tableta; las pantallas de lectura y preguntas siguen con la distribución de antes. Se acomodan a la Fire HD 10 con un panel al lado, como el inicio, y las respuestas se marcan con ✓ y ✕. Es la cuarta y última entrega.

No se afirma que esta distribución ni las marcas ayuden a leer mejor: son decisiones de diseño (`design-choice`).

Visto en un navegador a 1280×800: con letra grande y para dislexia, «Siguiente» queda fuera de la pantalla al leer; al responder una pregunta, la página crece y «Siguiente» queda al borde aun con letra normal.

## Metas

- Al leer y al responder, los botones y el aviso se ven sin desplazar la página, a 1280×800 y 800×1280, también con letra grande y para dislexia.
- Se distingue la respuesta correcta de la equivocada sin depender del color.

## No metas

- No cambian las reglas, los puntos, las misiones, los datos guardados ni el registro de ayudas.
- La práctica en voz alta (leer, pausa y repaso de palabras) no cambia.
- «Volver al texto» sigue cerrado hasta que se toca: mostrarlo siempre cambiaría lo que se registra como ayuda.
- El tipo, tamaño y espaciado de la letra de lectura no cambian.

## Antimetas

- Texto cortado sin que se note que sigue.
- Un botón o una opción tapados en algún tamaño.
- Que vaya a trompicones en la Fire.

## Enfoques

**Hasta dónde llegar.** (1) Solo acabado (✓/✕ e iconos): poco riesgo, se nota poco. (2) Además, acomodar a la tableta. **Elegido: 2.**

**Cómo acomodar.** (A) Panel al lado: los botones no le quitan alto al texto y el aviso no empuja nada; la columna de texto es más angosta. (B) Barra fija abajo: se parece más a lo de antes, con menos alto para leer. **Elegido: A.**

## Pantallas

Lectura, preguntas y detector de metales, incluidas las preguntas que siguen a una práctica en voz alta.

| Disposición | Contenido | Panel |
|---|---|---|
| Acostada | A la izquierda | A la derecha |
| Parada | Arriba | Cerrar y progreso arriba; el resto abajo, fijo |

- **Contenido:** al leer, el título, el aviso de texto fácil y el texto. Al preguntar, el tipo de pregunta, «Volver al texto», la pregunta, la pista y las opciones. Si no cabe, se desplaza solo ese recuadro, y un borde difuminado avisa que sigue más abajo. Cada sección y cada pregunta empiezan arriba.
- **Panel:** cerrar, progreso y cronómetro (si está activo); la mascota y el aviso después de responder; «Escuchar», «Texto fácil» y comodín (si está activo) al leer; «Siguiente».
- La mascota sigue las reglas de hoy: no aparece al leer ni antes de responder, y se oculta si se abre «Volver al texto».

- **Doble toque:** «Siguiente» queda fijo en el mismo punto al preguntar y al leer. Un segundo toque no puede saltarse una lectura ni una pregunta.

**Restricción:** la práctica en voz alta, su pausa y su repaso se dibujan en la misma pantalla y con las mismas piezas; la disposición nueva se aplica solo a lectura, preguntas y detector.

## Marcas en las respuestas

| Caso | Marca |
|---|---|
| Elegida y correcta | ✓ en lugar de la letra |
| Elegida y equivocada | ✕; la correcta lleva ✓ |
| «Adivinar» (vale cualquiera) | La elegida queda resaltada, sin ✓ ni ✕ y sin los colores de acierto |
| Detector, encontrado | ✓ junto al texto de la opción (no tiene letra) |
| Detector, otros intentos | Tibio y caliente como hoy, sin ✕ |

Las marcas son iconos propios. Cada opción marcada dice «correcta» o «incorrecta» a un lector de pantalla (`es` y `en`); en «Adivinar», «elegida».

## Emojis

En lectura, preguntas y detector, iconos propios (o nada) en lugar de los emojis de la interfaz, incluidos los de los textos (💡 ✨ 💬 🔇 🔉 🔊 🔔 🎉); las historias, preguntas y opciones no se tocan. Se quita el emoji del mundo junto al título del texto. En el resultado se quedan el emoji del mundo y el del premio.

## Resultado

Sin panel. Solo se ajusta para que se vea bien en ambas orientaciones; con letra normal, «Volver al mapa» se ve sin desplazarse cuando no hay premio ni mundo nuevos.

## Cómo se comprueba

- Las pruebas de hoy siguen pasando; prueba de que estas pantallas no traen emojis de interfaz.
- En el navegador, a 1280×800 y 800×1280, de día y de noche, con letra normal y grande para dislexia: texto más largo, pregunta acertada y fallada, «Volver al texto» abierto, adivinar, detector y resultado.
- Con menos alto útil, por las barras del navegador: acostada 1280×680 y parada 800×1160, sin que se desplace la página.
- Un doble toque en «Siguiente» no salta nada.
- La práctica en voz alta se ve igual que antes.
- Probar en la Fire.

## Decisiones de quien diseña, para revisar

- En «Adivinar» se quitan también los colores de acierto de la opción; el aviso de ánimo sigue como hoy.
- Solo en un teléfono (bastante más pequeño que la Fire con sus barras) la página se desplaza entera como antes, en vez de encoger el recuadro.
- Si el aviso es largo (pista, dato curioso y definición), se desplaza dentro del panel; «Siguiente» no se mueve.
- Si la respuesta correcta queda fuera de la vista al fallar, el recuadro se desplaza para mostrarla.

## Queda a quien construya

Anchos y posiciones exactas, el punto en que se cambia de disposición y la organización del código.

## Riesgos aceptados

- La columna de texto es más angosta, así que un texto largo con letra grande se desplaza dentro del recuadro.
- Nada de la interfaz nueva se ha probado en la tableta.
