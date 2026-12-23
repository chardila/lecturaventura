# Pistas graduadas para palabras (roadmap 4.4)

**Estado:** aprobado el 22 de diciembre de 2026. **«Propuesta»** señala lo que decidí al redactar.

## Para qué

Que ante una palabra marcada haya ocasión de intentarla antes de oírla. Hoy suena al primer toque. Que esto ayude a leer es una `product-hypothesis`; no se ha comprobado.

**No son objetivos:** pista por contexto (la frase ya está a la vista y habría que escribir una por palabra), pistas en la lectura de cuentos, cambiar el repaso, medir aprendizaje.

## Enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| **Dos toques sobre la palabra (elegido)** | Sin botones nuevos, en su sitio | El segundo toque hay que descubrirlo |
| Sílabas y botón «Oírla» | Más evidente | Un elemento más en una pantalla con cuatro botones |
| Las voces dicen las sílabas | Suena divertido | Pronuncian mal las sílabas sueltas y dan la solución sin intento |

## Cómo funciona

1. **Primer toque** en una palabra marcada: se muestra separada en sílabas, sin sonido, con el mensaje «Léela por partes. Tócala otra vez para oírla.»
2. **Segundo toque:** suena la palabra. Los siguientes la repiten.

```
El  [ as·tro·nau·ta ]  miraba las estrellas.
```

- Una palabra de **una sola sílaba** suena al primer toque.
- Las sílabas conservan mayúsculas y signos de la palabra. El nombre accesible del botón sigue siendo la palabra entera.
- **Propuesta:** el primer toque no cierra el micrófono, porque no suena nada. El toque que suena lo cierra, como hoy.
- **Propuesta:** al volver a leer la frase, la palabra se muestra entera otra vez; si ya se vieron sus sílabas, el siguiente toque la dice.
- «Oír la frase» no cambia.

## Qué se guarda y qué se muestra

- Pedir cualquier ayuda añade la palabra a `miss` (y por tanto a las palabras difíciles), como hoy.
- Campo nuevo `said`: las palabras de `miss` que además se oyeron.
- `sup` suma `syl` (se vieron sílabas). `model` sigue significando «se oyó una palabra». Ambos cuentan como lectura **con apoyo**.
- En «Lecturas», las palabras con ayuda se separan en **«vio las sílabas»** y **«la oyó»**.
- Un evento anterior no tiene `said`: todas sus `miss` cuentan como oídas. La versión del registro sigue en 1.
- Se actualiza `docs/09-events-and-metrics.md` y el roadmap, que además sigue hablando del iPad.

## Criterios de aceptación

- Primer toque: sílabas y ningún sonido. Segundo: suena.
- Monosílaba: suena al primero.
- Vista solo por sílabas, la frase queda «con apoyo» y la palabra entra en el repaso.
- Los datos anteriores se leen igual.

## Queda para quien implemente

Nombres, separador y estilo de las sílabas, y cómo se recuerda el paso de cada palabra.
