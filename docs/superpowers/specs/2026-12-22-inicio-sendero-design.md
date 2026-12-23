# Inicio con sendero y panel

**Estado:** BORRADOR, pendiente de aprobación · **Fecha:** 2026-12-22 · **Etiqueta:** `diseño` · **Maquetas:** `docs/superpowers/mockups/2026-12-22-inicio.html` (opción A)

## Intención

En la tableta acostada los mundos quedan casi fuera de la pantalla, y son lo que se viene a tocar. El inicio pasa a ser un mapa (un sendero de campamento) con un panel al lado, que se ve entero de un vistazo y muestra por dónde va cada quien. Es la tercera de cuatro entregas.

No se afirma que el sendero ayude a leer mejor: es una decisión de diseño.

## Metas

- Ver el mapa, las misiones y los botones sin desplazarse, con letra normal, a 1280×800 y 800×1280.
- Un botón «Seguir» que lleva a donde toca.
- Mismas reglas de desbloqueo, misiones, estrellas y monedas de hoy; no cambian los datos guardados.

## No metas

- Las demás pantallas (historias de un mundo, lectura, preguntas) no cambian.
- Sin premios, contadores ni mundos nuevos.
- El sendero no se anima.

## Antimetas

- Que presione: nada de «te faltan X» destacado, ni rachas más visibles que hoy.
- Que se vea bonito pero vaya a trompicones en la Fire.
- Que una parada o un botón quede cortado o tapado en algún tamaño.

## Enfoques

**Qué es el mapa.** (A) Sendero con paradas. (B) Las tarjetas de hoy reubicadas: menos trabajo y riesgo, pero sigue pareciendo una lista. **Elegido: A.**

**Cómo se dibuja.** (1) Camino dibujado y paradas en posiciones fijas, una disposición acostada y otra parada: se ve como la maqueta; un sexto mundo exige dibujar otra parada. (2) Zigzag automático: admite cualquier número, pero queda rígido y las uniones se descuadran. **Elegido: 1.**

## Disposición

- **Acostada:** mapa a la izquierda, panel a la derecha. **Parada:** mapa arriba, panel abajo en dos columnas.
- **Panel:** mascota (responde al tocarla), saludo y nivel, cambiar de jugador; estrellas, monedas y racha; las cuatro misiones; «Seguir»; Descubre, Libro del tesoro, Práctica en voz alta (solo español) y Cambiar mascota. Reemplaza la barra superior en el inicio; las otras pantallas la conservan.
- **Mapa:** los mundos cortos son paradas en orden de desbloqueo. Las dos series largas son cabañas a un lado. Cada parada y cabaña abre lo mismo que hoy abre su tarjeta.
- Cada parada muestra su estado sin depender solo del color: terminado (✓ y «3/3»), abierto (cuántas van), y cerrado (candado, borde discontinuo y las estrellas que pide; al tocarlo, el mismo aviso de hoy). La parada o cabaña de «Seguir» se destaca y tiene al lado la mascota, que es decorativa.

## «Seguir»

Lleva a la lista de historias de un destino (no abre una historia):

1. El primer mundo del sendero que esté abierto y tenga historias sin terminar.
2. Si no hay ninguno, la primera serie larga con historias sin terminar.
3. Si todo lo abierto está terminado, el botón no aparece y la mascota se queda en la última parada abierta (o en la última cabaña si no hay sendero).

El botón dice «Seguir: {nombre del mundo}».

## Ajuste «Historias que ve este jugador»

- Solo largas: no hay sendero; el mapa muestra las dos cabañas.
- Solo cortas: no hay cabañas.

## Accesibilidad y textos

- Paradas y botones de 64 px como mínimo; cada parada es un botón cuyo nombre incluye el mundo y su estado, y se recorren en orden.
- Con letra grande o letra para dislexia el inicio puede desplazarse en vertical, pero nada se corta ni se solapa.
- Iconos propios; textos nuevos en `es` y `en`; colores por tokens, de día y de noche.

## Cómo se comprueba

- Pruebas de la regla de «Seguir» y de cada ajuste de historias.
- Capturas en ambas orientaciones, de día y de noche, en tres momentos (sin empezar, a medias, todo terminado), solo largas, inglés y letra grande.
- Probar en la Fire.

## Queda a quien construya

Posiciones exactas, forma del camino y de las cabañas, tamaños y organización del código.

## Riesgos aceptados

- Los nombres largos de los mundos pueden ocupar dos líneas.
- Añadir un sexto mundo corto exige tocar el dibujo.
