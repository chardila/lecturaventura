# Estilo nuevo: campamento de lectura

**Estado:** BORRADOR, pendiente de aprobación · **Fecha:** 2026-12-22 · **Etiqueta:** `diseño`
**Maqueta:** `docs/superpowers/mockups/2026-12-22-estilo.html`, dirección **A** (abrir en el navegador).

## Intención

La interfaz se ve anticuada y plana. Se quiere que LecturAventura sea hermana de la app de tablas (mismas piezas: colores por tokens, bordes y sombras marcados, Nunito, iconos propios), con escenario propio: un campamento de lectura.

Es la primera de cuatro entregas: **estilo** (esta), mascotas en lugar de avatar, inicio con mapa y panel, y pantallas de lectura y preguntas.

## Metas

- Todas las pantallas y diálogos, incluida la zona de padres, usan el estilo nuevo, de día y de noche.
- Se ve bien en la Fire HD 10 en horizontal y vertical.
- Sigue funcionando sin internet y como un solo `index.html`.

## No metas

- No cambia la distribución de las pantallas, la lógica, los datos guardados ni las recompensas.
- Sin mascotas, mapa nuevo ni ✓/✕ en las respuestas (entregas siguientes).
- Sin modo de día/noche automático.
- No cambia el tipo de letra, tamaño ni espaciado del texto de lectura (`--font-read` y los ajustes `readFont` y `readScale`).

## Antimetas

- Un fondo que compita con el texto.
- Una pantalla a trompicones en la Fire.
- Quedar a medias entre el estilo viejo y el nuevo.

## Enfoques

| | Qué hace | Coste |
|---|---|---|
| **1 (elegido)** | Cambiar la piel sobre lo que hay: tokens y estilos actuales actualizados. | Menor; no se mueven pantallas. |
| 2 | Hoja de estilos nueva desde cero. | Hay que rehacer todo de una vez; más riesgo de romper. |
| 3 | Dos estilos con un interruptor. | Permite volver atrás, con doble mantenimiento. |

## Diseño

### Colores

- Todos los colores de la interfaz salen de tokens en `src/styles.css`, definidos para día (`:root`) y noche (`[data-theme="dark"]`). Se conservan los valores guardados `light` y `dark`.
- Base (de la maqueta):

| | Día | Noche |
|---|---|---|
| Fondo | `#d4ecd9` | `#14293a` |
| Superficie | `#fdf6e6` | `#1f3b46` |
| Principal | `#2f7d4f` | `#7ad19a` |
| Tinta | `#1c2b24` | `#f3f6ee` |
| Acento (botón principal) | `#ffc53d` | `#ffc53d` |

- Los colores fijos que hay fuera de los tokens (práctica en voz alta, detector, avisos de acierto y error) pasan a tokens.
- Contraste AA para texto en ambos temas; 3:1 para bordes e iconos que informan.
- Cada color de relleno tiene su propia tinta: nada de blanco fijo sobre el principal (de noche es verde claro), incluidos el selector de ajustes, la letra de la respuesta correcta y el aviso emergente.
- Los estados (respuesta desactivada, bloqueado, misión cumplida) se hacen con tokens, no con opacidad sobre el texto.
- `theme-color` en `build.sh` pasa al fondo de día.

### Piezas

- Tarjetas, botones, barras y diálogos: borde sólido de 3 px, radio amplio y sombra sólida abajo; el botón se hunde al tocarlo. Botón principal en amarillo con tinta oscura.
- Se quitan `backdrop-filter` y las sombras difusas. Solo se animan `transform` y `opacity`, salvo el ancho de las barras de progreso, que ya existe.
- Objetivos táctiles de 64 px como mínimo para quien lee (los que ya lo cumplen no cambian de tamaño; la zona de padres conserva los suyos).
- Lo bloqueado se distingue por borde discontinuo y candado, no solo por color.

### Escenario

- SVG propio, plano y quieto: colinas, pinos, carpa y fogata abajo y en los bordes; sol de día, luna y estrellas de noche. Sus colores salen de tokens.
- Está en todas las pantallas, fijo a la ventana (no se desplaza con la página), fuera de las secciones `.screen` (que se animan), detrás del contenido y sin capturar toques.
- En vertical los pinos y la carpa siguen visibles: no basta recortar el dibujo horizontal.
- Ningún texto queda directamente sobre el dibujo: títulos, subtítulos y notas sueltas llevan una superficie detrás.

### Letra

- Nunito 800 y 900 (licencia OFL) en controles, títulos de pantalla, chips y etiquetas. El archivo de la fuente y `OFL.txt` se guardan en el repo y `build.sh` la incrusta en `index.html` (unos 70 KB más). El aviso de copyright y licencia va en un comentario junto a la fuente incrustada, porque solo se publica `index.html`.
- El texto corriente, el de lectura, las preguntas y las respuestas conservan la letra actual, aunque sean botones.

### Iconos

- Iconos SVG propios reemplazan los emojis de los **controles**: barra superior, botones, cerrar, candados, misiones, encabezados de sección, tipo de ejercicio, cronómetro y avisos emergentes. Los emojis que van dentro de textos de botón en `src/content.js` se quitan en `es` y `en`.
- Cada botón que solo tiene icono conserva su nombre accesible.
- El confeti pasa a ser papelitos de colores.
- Estrellas, monedas y racha usan el mismo icono en todos los sitios donde salen: barra, tarjetas, «Se abre con», resultado e informe.
- **Se quedan como emoji:** mundos e historias, avatares, contenido de los ejercicios, banderas y las frases de felicitación o ayuda.

### Error incluido

El aviso emergente vacío asoma como una mancha negra abajo: debe quedar fuera de la vista cuando no se muestra. Cuando se muestra, debe leerse también de noche (hoy es texto blanco sobre casi blanco).

## Cómo se comprueba

- `node --test tests/*.test.js` en verde y `index.html` reconstruido.
- Prueba nueva: no quedan colores fijos fuera de los bloques de tokens ni `backdrop-filter`.
- Capturas de todas las pantallas y diálogos a 1280×800 y 800×1280, de día y de noche.
- Capturas además con el texto de lectura al tamaño máximo, con la letra para dislexia y con un perfil en inglés.
- Probar en la Fire después de publicar.

## Queda a quien construya

El dibujo de cada icono y del escenario, los nombres de los tokens, los tonos derivados de la tabla y las medidas que aquí no se fijan.

## Riesgos aceptados

- Los emojis de mundos e historias convivirán con los iconos nuevos hasta la entrega del mapa.
