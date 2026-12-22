# 05 — Principios técnicos

## Objetivo

Evolucionar el código existente de LecturAventura con cambios incrementales. La arquitectura actual debe inspeccionarse antes de proponer refactors.

## Principios

- No migrar de framework sin una necesidad demostrada.
- Mantener lógica pedagógica separada de presentación.
- Mantener contenido declarativo y versionado.
- Mantener el motor de actividades separado de los datos de historias.
- Separar captura de eventos, cálculo de métricas y recomendaciones.
- Poder reproducir cómo se obtuvo una métrica o recomendación.
- Versionar algoritmos y esquemas de eventos.
- Diseñar degradación elegante cuando audio, micrófono o red no estén disponibles.
- No requerir un LLM para que la experiencia principal funcione.
- Mantener accesibilidad: teclado, contraste, tamaño de texto y control de audio.

## Dominios lógicos sugeridos

1. **Profiles:** preferencias y configuración.
2. **Content:** historias, fragmentos, vocabulario, preguntas, metadatos y licencias.
3. **Reading activities:** ejecución de lectura acompañada, relectura y comprensión.
4. **Assessment:** observaciones y resultados de tareas.
5. **Learning model:** estado de habilidades y recomendaciones explicables.
6. **Audio:** TTS, reproducción y reconocimiento, aislados del juicio pedagógico.
7. **Reporting:** tendencias para adulto y progreso personal del niño.

Estos son límites conceptuales, no una instrucción para crear carpetas o servicios nuevos inmediatamente.

## Datos y privacidad infantil

- Recoger solo datos necesarios.
- Evitar almacenar audio por defecto.
- No enviar voz o texto infantil a servicios externos sin decisión explícita, consentimiento y revisión de privacidad.
- No incluir nombres completos ni datos identificables en telemetría.
- Definir exportación, borrado y retención.
- Revisar términos, región y tratamiento de datos de cualquier proveedor TTS/ASR/LLM.
- Evitar que prompts o logs incluyan información personal innecesaria.

## Pruebas

- Unitarias para normalización de texto y reglas.
- Casos de español colombiano y variaciones legítimas.
- Pruebas de alineación con omisiones, inserciones, repeticiones y baja confianza.
- Pruebas de métricas con cronologías conocidas.
- Pruebas de persistencia y migración de datos.
- Pruebas de accesibilidad y flujo sin micrófono.
- Fixtures versionados para resultados esperados.

## Decisiones pendientes de auditoría

Claude Code debe verificar en el repo:
- stack y entry points reales;
- estructura de módulos;
- persistencia y esquema de datos;
- funcionamiento offline;
- proveedores y límites de TTS/ASR;
- permisos y privacidad;
- cobertura de pruebas;
- contenido y licencias;
- cómo se calculan actualmente WPM, precisión y progreso.

No asumir que los nombres de módulos o la arquitectura descrita en conversaciones anteriores siguen coincidiendo con HEAD.
