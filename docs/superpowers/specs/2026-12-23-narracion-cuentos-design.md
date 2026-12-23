# Narración expresiva y música en los cuentos — diseño

Fecha: 2026-12-23. Estado: borrador para revisar.

## Intención
La voz actual (`es-CO-SalomeNeural`) suena monótona para leer cuentos. En los cuentos importan la emoción y la entonación. En una prueba con muestras ganó una voz colombiana de Gemini con una melodía suave de fondo.

## Objetivos
- Las páginas en español de los 22 cuentos ilustrados se oyen con la voz de la muestra ganadora, con emoción y personajes.
- Una melodía suave acompaña el cuento y se puede apagar.
- Sigue funcionando sin internet después de descargar.
- Sin pagos.

## Fuera de alcance
Inglés, historias de los mundos, vocabulario, palabras y frases de práctica (siguen con `edge-tts`), narrar en automático, resaltar palabras, clonar voces.

## Enfoques considerados
| Enfoque | A favor | En contra |
|---|---|---|
| **A. Música en pista aparte (elegido)** | Continúa entre páginas, se apaga, se cambia sin regenerar voces | Más trabajo en la app; dos pistas a la vez por probar en la Fire |
| B. Música mezclada en cada audio | Casi sin cambios en la app | Reinicia en cada página, no se apaga, cambiarla obliga a regenerar |

## Voz
- Modelo `gemini-3.8-flash-tts`, voz `es-419-podcaster-13` (mujer, Bucaramanga), API `v1beta/interactions`.
- Clave leída de `~/.config/gemini-tts.key`, de un proyecto sin facturación. Nunca en el repo, en argumentos ni en la salida.
- Estilo base, el de la muestra: *"Colombian Spanish children's storyteller reading a bedtime story aloud to a young child. Very expressive and playful, clear diction, unhurried, with dramatic pauses and a different voice for each character."*
- A eso se suma una nota de emoción por página (las 280), escrita una vez y guardada en un archivo de `tools/`. La muestra ganadora las tenía.
- El texto se envía tal cual está en `src/books.js`.

## Generación
- Herramienta nueva `tools/generar-narracion.js`: una petición por página, WAV → MP3 mono, volumen igualado a −18 LUFS.
- Reanudable: ante un límite de cuota se detiene, informa cuántas faltan y la siguiente corrida sigue ahí.
- Reemplaza el MP3 de esa página (`audio/es/<clave>.mp3`) y lo anota en un registro versionado (clave, huella del archivo, voz, estilo).
- `generar-voces.js` respeta ese registro. Una página con texto editado queda con voz `edge-tts` de respaldo hasta volver a narrarla, y la herramienta nueva la lista como pendiente.
- Marca para revisar los audios con duración rara respecto a su texto (posible texto omitido o inventado).
- **Piloto primero:** un cuento completo («El pajarito astuto»), se escucha, y solo entonces el resto.
- Antes de publicar, un adulto escucha los audios nuevos (regla del proyecto para contenido generado por IA). A Gemini solo se envían textos de cuentos, ningún dato de los niños.

## Que la tableta no use los audios viejos
La clave del clip depende solo del idioma y del texto, así que el audio nuevo tendría la misma dirección que el que ya está guardado. Cada clip narrado lleva en el manifiesto una huella `v`, y su dirección es `audio/es/<clave>.mp3?v=<huella>` (lo mismo que ya se hace con las imágenes). `resolve` y `pendingFor` en `src/voice.js` la usan.

## Música
- La misma melodía de la muestra (original, sintetizada por nosotros), generada por un script en `tools/` a un archivo en bucle, ya con su volumen bajo incorporado.
- Un segundo elemento `Audio`, desbloqueado en el primer toque igual que el de la voz.
- **Empieza** al tocar «Escuchar» en una página de cuento. **Sigue** al pasar de página. **Se detiene** al llegar a las preguntas, al cerrar el cuento y al ocultar la app.
- Botón de nota musical en la cabecera de la página para apagarla o prenderla; la elección se guarda por perfil. Arranca prendida. Prenderla la inicia en ese momento; detener la voz no detiene la música.
- Entra en el manifiesto para que «Voces y cuentos para usar sin internet» la descargue.

## Pruebas
- `tests/voice.test.js`: URL con huella en `resolve` y `pendingFor`; sin huella, igual que hoy.
- `tests/generar-voces.test.js`: el manifiesto conserva la huella y no pisa lo narrado.
- Herramienta nueva: qué páginas faltan, y reanudación tras error de cuota (sin llamar a la API).
- App: la música empieza, sigue, se detiene y respeta el apagado.
- En la Fire: voz y música a la vez, sin salto audible en el bucle, y modo avión tras descargar.

## Riesgos
- **Términos de Gemini:** piden mayoría de edad, excluyen apps dirigidas a menores y el uso de consumo. Generar audio para uso familiar es zona gris; se decidió seguir sabiendo esto. No vender ni promocionar la app con estos audios. Se anota en el README.
- **Cuota gratis:** el límite diario no está publicado; 280 páginas pueden tomar varios días. Precios y límites cambian desde 2027-01-01.
- **Peso:** los MP3 reemplazados se quedan en el historial de git, y el audio viejo en la caché de la tableta.
