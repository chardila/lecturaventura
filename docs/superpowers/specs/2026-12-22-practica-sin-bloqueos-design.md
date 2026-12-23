# Práctica sin bloqueos y reconocimiento en la tableta

**Estado:** aprobado el 22 de diciembre de 2026. **«Propuesta»** señala lo que decidí al redactar y se puede cambiar.

## 1. Para qué

Que se pueda practicar en voz alta **a solas o con un adulto, sin configurar nada y sin quedarse atascado**, en la tableta que se usa (Fire HD 10 Kids).

Una prueba corta en esa tableta mostró: el reconocedor del navegador no sirve; uno ejecutado dentro de la página (Vosk) carga, responde rápido y entiende bien una voz adulta; con voz infantil (muestra muy pequeña) rechazó lecturas buenas y aceptó alguna que no lo era. Por tanto **la máquina sugiere, no juzga** (`design-choice`).

**Sería un fracaso** tener que repetir porque la máquina no entiende, o que el informe presentara como medido algo que no sabe.

**No son objetivos:** grabar audio, usar servicios externos, medir la pronunciación, inglés, que la app abra sin conexión.

## 2. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Un solo modo, sin bloqueos (elegido)** | Se adapta solo, sin configurar | Sin adulto no se sabe si se leyó bien |
| B. Modos «sola» y «con adulto» | Datos más limpios | Dos flujos y hay que acordarse de cambiar |
| Servicio de IA externo | Quizá entienda mejor | La voz sale de casa; el de Gemini no admite menores |
| Grabar las frases dudosas | El adulto podría comprobarlas | Guarda voz infantil; queda para otro momento |

## 3. Cómo funciona la práctica

Si la app **acepta** la lectura, como hoy: felicitación y «Siguiente».

Si **duda**, marca las palabras y quien lee decide:

```
  El astronauta [miraba] las estrellas.

  [ 🔊 Oírla ]  [ 🎤 Otra vez ]  [ Seguir ➜ ]
                               adulto: [ ✓ Estuvo bien ]
```

- **Ya no hay relectura obligatoria ni modelado automático palabra por palabra.** El modelado desaparece.
- **Tocar una palabra marcada** la dice en voz alta. Esa es la ayuda pedida. **Propuesta:** solo esas palabras pasan a «palabras difíciles». Las dudas de la máquina no, porque a veces falla la frase entera.
- **Si no se oyó nada**, el micrófono se denegó o falló, también aparecen «Seguir» y «✓ Estuvo bien».
- **«Seguir»** no aparece antes de intentar leer.
- **«✓ Estuvo bien» no está protegido** (**Propuesta**): quien lee podría pulsarlo. Pedir la clave en cada frase sería peor.
- Sin reconocedor, «Ya la leímos» sigue como hoy.
- **Terminar la historia desbloquea la siguiente, sea como sea** (**Propuesta**). Se retira la regla del 20 % de ayudas. Lo ya desbloqueado se conserva. Riesgo aceptado: se puede pasar sin leer.
- El repaso de palabras difíciles no cambia: ya deja avanzar siempre.

## 4. Qué se guarda y qué se muestra

Cada frase se registra **una vez, al cerrarse**:

| Cómo se cerró | `src` | `out` |
|---|---|---|
| La app la aceptó | `asr` | `first` o `reread` |
| Un adulto pulsó ✓ | `adult` | `adult` |
| Se siguió después de una duda | `asr` | `doubt` |
| No se oyó nada, o botón sin reconocedor | `button` | `unknown` |

- Basta un intento con resultado para que sea `doubt` y no `unknown`.
- Haber oído la frase o una palabra sigue siendo **con apoyo** (`sup`: `audio`, `model`). `model` pasa a significar «se pidió oír una palabra».
- `miss` guarda las palabras pedidas. No se guardan las palabras dudosas ni transcripciones.
- Los eventos antiguos se leen igual (`modeled` sigue siendo válido). La versión del registro sigue en 1.

**«Lecturas»** muestra cuatro recuentos, sin porcentajes: aceptadas por la app (sin y con apoyo), confirmadas por un adulto (sin y con apoyo), con dudas sin revisar, y sin determinar. «A la primera» cuenta solo entre las aceptadas sin apoyo. Los textos dicen «la app la aceptó», nunca «se leyó bien», y aclaran que el botón del adulto no verifica quién lo pulsó.

Se actualiza `docs/09-events-and-metrics.md` (§4.2 y §5).

## 5. Reconocimiento en la tableta (Vosk)

- **Qué motor:** Vosk cuando su modelo está descargado en la tableta; si no, el del navegador, como hoy. No se decide por el nombre del navegador, porque Silk dice reconocer voz y no lo hace.
- **Descarga:** la inicia un adulto en la zona de padres (unos 46 MB), con indicación de avance y opción de borrarla. Sin ella la app funciona igual.
- **Fin de la lectura:** Vosk no para solo. Se cierra cuando se han oído todas las palabras, al pulsar «Listo», tras un silencio después de hablar, o al llegar a un máximo. Los tiempos son `product-hypothesis` (**Propuesta:** 3 s y 60 s), configurables en el código y ajustados en la tableta. Una pausa no cierra la frase.
- **Sin limitar el vocabulario** a la frase: en la prueba, limitarlo convertía errores en aciertos.
- **Publicación:** la librería y el modelo (Apache-2.0) se descargan al publicar, con suma verificada, fuera de `index.html` y del repositorio. Si fallan, **la publicación falla** y sigue el sitio anterior.
- **Privacidad:** la voz se procesa en la tableta; no se guarda ni se envía.
- Se añade una decisión de arquitectura (`docs/10-adr-reconocimiento.md`) y se retira `spike/vosk` y `/prueba-voz/`.

## 6. Límites conocidos

- La app no distingue voces e ignora lo que se dice de más: si un adulto lee la frase con el micrófono abierto, puede contar como aceptada.
- El reconocedor puede fallar en los dos sentidos.
- Sin comprobar en la tableta: memoria en una historia completa, audios entre frases y uso sin conexión.

## 7. Entregas, en este orden

1. **Flujo sin bloqueos y registro** (§3 y §4). Se puede hacer y probar sin Vosk.
2. **Vosk** (§5). Va después para no conectar un juez poco fiable al flujo que obliga a releer.

Se publican por separado, con aprobación en cada una.

## 8. Lo que queda para quien implemente

Nombres de funciones y módulos, textos exactos, diseño visual, cómo saber que Vosk dio su resultado final y cómo mostrar el avance de la descarga.

## 9. Criterios de aceptación

**Entrega 1**
- Tras una duda, silencio o fallo del micrófono siempre se puede seguir.
- Cada fila de la tabla de §4 tiene una prueba del evento y de su recuento.
- Terminar una historia la añade a las desbloqueadas.
- Un perfil y un registro actuales cargan sin cambios.

**Entrega 2**
- En la Fire: una historia completa sin recargas ni cierres, con audios entre frases.
- Una pausa a media frase no la corta.
- Sin el modelo descargado, o si falla, se puede practicar como hoy.
- En modo avión con la app ya abierta: comprobado y anotado.
