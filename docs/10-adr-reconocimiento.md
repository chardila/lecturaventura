# ADR 10: reconocimiento de voz dentro de la página

**Estado:** aceptado (2026-12-22). Sin validar en la tableta con la app completa.

## Contexto

La práctica en voz alta debe funcionar en la Fire HD 10 Kids. Su navegador (Silk) declara reconocimiento de voz pero no funciona. Una prueba corta mostró que Vosk, ejecutado dentro de la página, carga y responde rápido; con voz infantil (muestra muy pequeña) se equivoca en los dos sentidos.

## Decisión

- vosk-browser 0.0.8 con `vosk-model-small-es-0.42`, ambos Apache-2.0, sin gramática.
- Se usa solo si un adulto descargó el modelo en ese aparato; si no, el reconocedor del navegador.
- Se descargan al publicar, con suma SHA-256 verificada, a `voz/`; no van al repositorio ni a `index.html`. Si falla, no se publica.
- La máquina sugiere y quien lee decide; nunca bloquea.

## Alternativas descartadas

| Alternativa | Motivo |
|---|---|
| Servicio de IA externo | La voz saldría de casa; el de Gemini no admite menores |
| Solo el reconocedor del navegador | No funciona en la tableta objetivo |
| Grabar para que revise un adulto | Guarda voz infantil |

## Consecuencias

- Unos 46 MB de descarga por aparato; el navegador puede borrarlos y habrá que descargarlos otra vez.
- `vosk.js` (5,8 MB) no se guarda para uso sin conexión más allá de la caché del navegador.
- El fin de la lectura lo decide la app (`src/listening.js`); sus tiempos son `product-hypothesis`.
- Usa `ScriptProcessorNode`, obsoleto en la web; habrá que pasar a `AudioWorklet` si desaparece.
- Cambiar de modelo exige cambiar el nombre del archivo, y el adulto lo descarga de nuevo.
