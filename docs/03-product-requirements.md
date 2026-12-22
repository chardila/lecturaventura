# 03 — Requisitos de producto iniciales

## Visión

Una aplicación familiar de lectura que ayuda a cada niño a elegir experiencias atractivas, practicar habilidades concretas y observar su propio progreso.

## Usuarios

- Niño lector: interactúa con historias, audio, prácticas y retos.
- Adulto acompañante: configura perfiles, observa progreso y decide cuándo apoyar.
- Administrador de contenido: crea, revisa y publica historias y actividades.

## Principios

1. Una experiencia común, rutas individuales.
2. Aprendizaje antes que gamificación.
3. Autonomía y placer por leer.
4. Privacidad por defecto y minimización de datos infantiles.
5. Funcionar bien en el dispositivo disponible, con soporte offline donde ya exista.
6. No hacer inferencias clínicas.

## MVP propuesto

### MVP-1: observar mejor antes de adaptar
- Mantener perfiles actuales.
- Registrar eventos de lectura con contexto.
- Distinguir lectura independiente, lectura con modelo, lectura con pista y lectura corregida.
- Registrar respuestas de comprensión.
- Mostrar al adulto tendencias, no diagnósticos.
- Permitir revisar una sesión y corregir datos obviamente erróneos.

### MVP-2: práctica pedagógica completa
- Lectura acompañada y relectura con propósito.
- Preguntas literales e inferenciales.
- Vocabulario en contexto.
- Práctica opcional de palabras que necesitaron ayuda.
- Reaparición espaciada configurable y medible.

### MVP-3: recomendaciones explicables
- Recomendar una actividad por una razón visible.
- Permitir al adulto aceptar, posponer o descartar.
- No cambiar dificultad por una sola respuesta.
- Registrar por qué se hizo la recomendación.

## Historias de usuario

### Sesión de lectura
- Como niño, quiero elegir una historia apropiada a mis intereses para tener ganas de leer.
- Como niño, quiero escuchar una parte cuando lo necesite para poder continuar.
- Como niño, quiero poder releer sin sentir que he fallado.
- Como adulto, quiero saber si la lectura fue independiente o tuvo apoyo.

### Comprensión
- Como niño, quiero responder preguntas variadas sobre lo que leí.
- Como adulto, quiero distinguir comprensión literal de inferencial.
- Como editor, quiero revisar las respuestas esperadas y la evidencia textual que las sustenta.

### Palabras
- Como niño, quiero recibir una pista cuando una palabra sea difícil.
- Como adulto, quiero ver qué palabras siguen necesitando práctica.
- Como sistema, quiero recuperar palabras en contextos nuevos sin asumir que una sola respuesta prueba dominio.

### Progreso
- Como adulto, quiero observar tendencias por habilidad.
- Como niño, quiero ver mi propio progreso sin comparaciones con otras personas.
- Como sistema, quiero mostrar “datos insuficientes” cuando no haya evidencia suficiente.

## Criterios de aceptación generales

- Cada actividad declara qué habilidad pretende practicar.
- Cada resultado identifica condiciones de ayuda.
- No se presenta WPM como calificación global de lectura.
- No se marca una palabra como error confirmado basándose exclusivamente en ASR.
- Toda recomendación explica qué observación la motivó.
- Los perfiles no se comparan entre sí.
- Los datos pueden exportarse y eliminarse por perfil, según las capacidades de almacenamiento existentes.
- Las pruebas cubren casos normales, errores de reconocimiento y ausencia de permisos de micrófono.

## Fuera de alcance inicial

- Diagnóstico de TDAH, dislexia u otras condiciones.
- Evaluación clínica o estandarizada.
- Reconocimiento automático de prosodia como calificación de alto impacto.
- Ranking, competición entre hermanos o recompensas por velocidad.
- Generación libre de historias sin validación.
- Migración de framework por preferencia tecnológica.
