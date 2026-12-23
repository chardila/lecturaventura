# Mascotas en lugar de los avatares

**Estado:** BORRADOR, pendiente de aprobación · **Fecha:** 2026-12-22 · **Etiqueta:** `diseño`

## Intención

Cada jugador se identifica hoy con un emoji que elige un adulto. Pasa a tener una mascota animada, la misma colección de la app de tablas, que elige quien juega y que acompaña sin estorbar la lectura. Es la segunda de cuatro entregas (la primera, el estilo, está publicada).

No se afirma que la mascota ayude a leer mejor: es una decisión de diseño.

## Metas

- La mascota reemplaza al avatar en todas partes.
- Celebra al acertar, anima al fallar, responde al tocarla en el inicio y celebra al terminar una historia.
- Ningún perfil ni copia exportada se pierde.
- La app sigue siendo un solo `index.html` que funciona sin internet.

## No metas

- Sin accesorios, tienda ni premios ligados a la mascota; las monedas no cambian.
- Sin mapa nuevo ni cambios de distribución (entregas siguientes).
- Sin seguir el cursor ni sonidos propios.

## Antimetas

- Que algo se mueva junto a un texto que se está leyendo.
- Que la mascota juzgue lo que oyó el micrófono.
- Que se sienta como un regaño.

## Enfoques

**Cuánto reacciona.** (1) Quieta: solo reemplaza al avatar. (2) Celebra aciertos y finales. (3) Como en la app de tablas, en todo. **Elegido:** un punto entre 2 y 3: celebra, **anima al fallar**, responde al tocarla, y no aparece mientras se lee o se usa el micrófono.

**Cómo se incluyen las imágenes.** (1) Recortadas a las caras que se usan, dentro de `index.html`: unos 0,8 MB más. (2) Completas dentro: unos 1,6 MB más. (3) Archivos aparte: casi no crece, pero cambia la publicación y sin internet una mascota podría no cargar. **Elegido: 1.**

## Cómo se comporta

| Momento | Mascota | Cara |
|---|---|---|
| «¿Quién juega?» y zona de padres | La de cada perfil, quieta | tranquila |
| Barra superior (inicio y listas) | La del perfil; al tocarla responde | tranquila; al tocar, parpadeo, corazón, brillo o feliz |
| Leer un texto | No aparece | |
| Pregunta, antes de responder | No aparece | |
| Respuesta correcta o predicción | Aparece junto al aviso | brillo o feliz, alternando |
| Respuesta equivocada | Aparece junto al aviso | corazón |
| Detector de metales | Solo al encontrarlo | feliz |
| Práctica en voz alta y repaso de palabras | No aparece | |
| Resultado de la historia | Grande | feliz |

- Si durante una pregunta se abre «Volver al texto», la mascota se oculta.
- El único movimiento es un pequeño salto al cambiar de cara; se respeta «reducir movimiento».
- Las preguntas que vienen después de una práctica en voz alta se comportan como las demás.

## Elegir mascota

- Cada perfil, nuevo o existente, ve **una vez** «Elige tu mascota» al entrar, con 21 para escoger.
- Si el avatar actual tiene mascota igual (zorro, panda, rana, pingüino, búho), sale marcada; si no, el zorro. Volver atrás deja la marcada y no se pregunta otra vez.
- Un botón «Cambiar mascota» en el inicio, junto a «Libro del tesoro», permite cambiarla.
- El adulto ya no elige avatar: la fila desaparece del formulario.

## Datos

- El perfil gana `mascot` y `mascotChosen`. Un valor desconocido cae en el zorro.
- El campo `avatar` se conserva sin mostrarse: así, volver a la versión anterior no pierde nada y las copias viejas se importan igual.
- No cambia la versión del formato guardado.

## Imágenes

- Las 21 hojas recortadas (tranquila, parpadeo, corazón, brillo, feliz) se guardan en `src/mascots/`, con un script que las regenera y su licencia MIT.
- `build.sh` las incrusta una sola vez cada una, con el aviso de la licencia.
- Las imágenes son decorativas para lectores de pantalla; cada botón de elegir dice el nombre de la mascota y el de la barra tiene nombre accesible, en `es` y `en`.
- Tocables de 64 px como mínimo.

## Cómo se comprueba

- Pruebas de la migración de perfiles (avatar con y sin mascota equivalente, copia vieja, valor desconocido) y de qué cara sale en cada evento.
- Prueba de que `index.html` trae las 21 y su licencia.
- Capturas a 1280×800 y 800×1280, de día y de noche.
- Probar en la Fire, incluido cuánto tarda en abrir.

## Queda a quien construya

Tamaños y posición exacta de la mascota, el aspecto de la pantalla de elegir y la organización del código.

## Riesgos aceptados

- Dos perfiles pueden elegir la misma mascota; los distingue el nombre.
- `index.html` pasa de 0,4 a unos 1,2 MB; el efecto en el arranque en la Fire no está medido.
- Añadir una cara más exige volver a generar las hojas.
