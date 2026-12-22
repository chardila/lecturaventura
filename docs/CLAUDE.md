# Claude Code — LecturAventura

## Misión

Ayudar a evolucionar LecturAventura como una aplicación familiar de aprendizaje lector basada en evidencia, sin reescrituras innecesarias ni afirmaciones pedagógicas no sustentadas.

## Antes de programar

1. Lee `README.md` y todos los documentos de `docs/`.
2. Inspecciona el repositorio actual y confirma el estado real del código.
3. No asumas que los documentos describen exactamente el código existente.
4. Produce primero un informe de auditoría con:
   - estructura y stack;
   - flujos principales;
   - modelo de datos y persistencia;
   - cálculo de métricas;
   - uso de TTS/ASR;
   - pruebas existentes;
   - riesgos y deuda técnica.
5. Cita rutas, funciones y fragmentos concretos del repo para cada hallazgo.

## Reglas pedagógicas

- No diagnosticar ni inferir condiciones clínicas.
- No usar edad o CI como sustituto de medición lectora.
- No comparar perfiles ni hermanos.
- No usar WPM como puntuación global.
- Diferenciar precisión, fluidez, vocabulario, comprensión, retención y transferencia.
- Tratar ASR como señal incierta; nunca como verdad absoluta.
- Cada actividad debe declarar habilidad objetivo y evidencia de resultado.
- No introducir puntos, cronómetros o recompensas por rapidez sin justificar su función.
- La experiencia debe preservar autonomía, confianza y placer por leer.

## Reglas de evidencia

- Toda funcionalidad pedagógica nueva debe enlazar a una fuente en `docs/01-evidence-review.md` o proponer una fuente para revisión.
- Diferenciar `evidence-supported`, `design-choice` y `product-hypothesis`.
- No extrapolar resultados de un meta-análisis a eficacia demostrada de esta aplicación.
- No inventar umbrales de dominio. Si se proponen, marcarlos como hipótesis y hacerlos configurables.
- No publicar contenido generado por IA sin validación de estructura, coherencia, adecuación y respuesta esperada.

## Reglas de ingeniería

- Preferir el cambio mínimo que resuelva el problema.
- No migrar framework, almacenamiento o arquitectura sin ADR y justificación.
- Mantener compatibilidad con datos existentes o diseñar migración y rollback.
- Añadir pruebas para cada cambio de lógica.
- No introducir servicios externos ni transmitir datos infantiles sin aprobación explícita.
- Mantener el flujo principal útil sin LLM y con degradación cuando no haya micrófono/red.
- No hacer refactors amplios mezclados con cambios funcionales.

## Formato de trabajo

Para cada tarea:
1. **Entendimiento:** objetivo y comportamiento actual.
2. **Evidencia:** fuentes y principio pedagógico.
3. **Plan:** archivos a tocar y cambio mínimo.
4. **Riesgos:** datos, accesibilidad, privacidad, ASR, regresiones.
5. **Implementación:** cambios pequeños y comprobables.
6. **Validación:** pruebas ejecutadas y resultados.
7. **Documentación:** actualizar docs y decisiones.

No comenzar una implementación de varias funcionalidades en una sola tanda. Proponer primero un plan revisable y esperar aprobación cuando el cambio altere el modelo pedagógico, los datos personales o la arquitectura.
