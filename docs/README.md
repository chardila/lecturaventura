# LecturAventura — Documentación fundacional

**Estado:** borrador de producto y marco pedagógico para revisión  
**Fecha:** 21 de diciembre de 2026  
**Propósito:** establecer una base verificable para evolucionar LecturAventura sin iniciar una reescritura ni implementar funcionalidades por intuición.

## Cómo usar este paquete

1. Leer `docs/01-evidence-review.md` antes de decidir qué enseñar.
2. Leer `docs/02-pedagogical-model.md` para definir habilidades y experiencias.
3. Leer `docs/03-product-requirements.md` para delimitar el producto y el MVP.
4. Leer `docs/04-measurement-and-adaptation.md` antes de modificar métricas o personalización.
5. Leer `docs/05-technical-principles.md` antes de cambiar arquitectura o persistencia.
6. Usar `CLAUDE.md` como instrucciones de trabajo para Claude Code.

Estos documentos son una **línea base**, no una especificación cerrada ni una afirmación de que cada intervención propuesta ya haya sido validada en LecturAventura. Las decisiones marcadas como `HIPÓTESIS` requieren prototipo, revisión y evaluación.

## Principios no negociables

- La aplicación debe apoyar el aprendizaje y el placer por leer; no convertir cada lectura en un examen.
- Evaluar habilidades lectoras observables, no inferirlas por edad, CI, diagnóstico o velocidad aislada.
- No comparar hermanos ni mostrar rankings entre perfiles.
- Separar progreso de aprendizaje, actividad y engagement.
- No diagnosticar dislexia, TDAH ni otras condiciones.
- La IA puede asistir en la creación de contenido, pero no debe ser la autoridad final para calificar lectura o declarar dominio.
- Toda afirmación pedagógica importante debe tener una fuente y un nivel de confianza explícito.
- No hacer una reescritura tecnológica sin demostrar primero que la arquitectura actual lo impide.

## Secuencia de trabajo sugerida

**Fase 0 — Auditoría del repositorio**
- Inventariar pantallas, módulos, datos, almacenamiento, audio, reconocimiento de voz, pruebas y despliegue.
- Contrastar los documentos con la implementación real.
- No modificar código todavía.

**Fase 1 — Especificación pedagógica y de producto**
- Definir habilidades, actividades, evidencias, medidas y criterios de aceptación.
- Identificar qué puede medirse de forma fiable en el entorno actual.
- Priorizar el MVP.

**Fase 2 — Instrumentación**
- Corregir la semántica de eventos y métricas.
- Registrar ayudas, repeticiones, pausas, errores y condiciones de medición.
- Validar datos con sesiones manualmente observadas.

**Fase 3 — MVP de aprendizaje**
- Lectura acompañada/repetida.
- Comprensión explícita.
- Vocabulario contextual.
- Práctica de palabras que requieren apoyo.
- Informe familiar centrado en progreso y próximos pasos.

**Fase 4 — Adaptación y evaluación**
- Recomendaciones explicables.
- Retención y transferencia a textos no practicados.
- Ajustes basados en datos, no en umbrales inventados.

## Regla de implementación para Claude Code

Antes de cambiar código:
1. Inspeccionar el repositorio y localizar el comportamiento existente.
2. Citar archivos y funciones concretas que se verán afectados.
3. Proponer el cambio más pequeño compatible con la arquitectura actual.
4. Separar hechos observados, decisiones de producto e hipótesis.
5. Añadir o actualizar pruebas.
6. No implementar cambios pedagógicos sin actualizar la documentación correspondiente.
