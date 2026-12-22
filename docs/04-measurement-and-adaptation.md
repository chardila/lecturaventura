# 04 — Medición, evaluación y adaptación

## 1. Separar cuatro conceptos

- **Engagement:** uso, elecciones, sesiones y continuidad.
- **Desempeño en actividad:** qué ocurrió durante una tarea concreta.
- **Aprendizaje:** cambio relativamente estable en una habilidad.
- **Transferencia:** capacidad de aplicar la habilidad en un texto nuevo.

No usar engagement como sustituto de aprendizaje.

## 2. Registro de eventos

Cada evento debería registrar, cuando aplique:
- `profileId`
- `sessionId`
- `contentId` y `contentVersion`
- `activityType`
- `skillTargets`
- `timestamp`
- `attemptNumber`
- `responseMode` (oral, selección, escritura, etc.)
- `supportLevel` (independiente, audio modelo, pista, ayuda adulta)
- `recognitionSource` (ASR, adulto, autoevaluación, respuesta cerrada)
- `rawOutcome` y `normalizedOutcome`
- `duration` y definición exacta de qué intervalo mide
- `confidence` del reconocedor, si existe
- `device/browser/language` cuando sea necesario para depurar sesgos técnicos.

Minimizar datos personales y no almacenar audio infantil por defecto. Si se considera almacenar audio, debe diseñarse consentimiento, retención, seguridad y eliminación antes de implementarlo.

## 3. Métricas

### Precisión
- palabras objetivo leídas correctamente / palabras objetivo evaluables;
- tipos de error;
- autocorrecciones;
- ayudas recibidas;
- fuente y fiabilidad de la observación.

### Fluidez
- precisión;
- continuidad;
- pausas y agrupación sintáctica;
- prosodia, si se evalúa de forma válida;
- ritmo o WPM solo como medida contextual con ventana temporal claramente definida.

### Comprensión
- resultado literal;
- resultado inferencial;
- vocabulario contextual;
- calidad de explicación/resumen mediante rúbrica;
- evidencia textual usada.

### Retención y transferencia
- desempeño tras un intervalo;
- desempeño con palabras/textos no practicados;
- independencia respecto de ayudas.

## 4. Reconocimiento automático de voz (ASR)

ASR es una señal imperfecta, no un juez.

- No tratar una transcripción como verdad de referencia.
- Separar error del niño, error del reconocedor y caso ambiguo.
- Permitir “no se pudo determinar”.
- No penalizar acento regional.
- Validar con voces infantiles, ruido doméstico, micrófonos y navegadores reales.
- Registrar confianza y condiciones.
- Ofrecer confirmación humana o una ruta sin ASR.
- No mostrar una palabra como incorrecta si la confianza es insuficiente.

## 5. Adaptación

Usar estados descriptivos por habilidad:
- `not_observed`
- `introduced`
- `practicing`
- `provisional_strength`
- `needs_more_evidence`

Evitar declarar `mastered` con una única respuesta o una única actividad. Para hablar de dominio, exigir evidencia repetida en más de una sesión y, cuando sea posible, más de un tipo de tarea y un texto nuevo.

No fijar umbrales universales de 85%, 90% o 95% sin validación. Los umbrales iniciales son hipótesis configurables, no verdades pedagógicas.

Cada recomendación debe almacenar:
- habilidad objetivo;
- observaciones que la justifican;
- regla/version de algoritmo;
- actividad sugerida;
- nivel de confianza;
- posibilidad de omitir o cambiar.

## 6. Evaluación del producto

Para evaluar una mejora:
1. Definir habilidad y resultado primario antes del experimento.
2. Obtener línea base con más de una observación cuando sea posible.
3. Usar textos equivalentes no practicados para transferencia.
4. Comparar desempeño con y sin apoyo.
5. Repetir medidas en el tiempo.
6. Registrar cambios de contenido, dispositivo y reconocedor.
7. Interpretar tendencias con cautela; una sola familia no constituye una muestra para afirmar eficacia general.

El producto puede ser útil para una familia sin demostrar eficacia generalizable. No presentar un caso familiar como ensayo científico.
