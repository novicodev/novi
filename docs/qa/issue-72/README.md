# Issue #72: lectura de información del cliente

Contenido presenta las respuestas canónicas completas por secciones, con etiquetas
y opciones del registro existente. Las preguntas requeridas aplicables sin valor
se distinguen de las opcionales vacías; los errores de lectura incluyen reintento.
Las respuestas históricas registradas se conservan fuera de la ruta actual.

«Corregir información» conserva la corrección existente. Los briefs históricos
siguen legibles y editables; el catálogo no requiere un brief adicional.
La lectura no depende de una receta React y no escribe respuestas ni configuración.

Pruebas enfocadas: `pnpm exec vitest run src/lib/onboarding/answer-summary.test.ts
src/lib/actions/project-client-information.test.ts` (9 pruebas aprobadas).
El recorrido completo y su validación se documentan al integrar los originales.

Sin migraciones ni cambios de permisos. Rollback: retirar el loader, modelo y
componente de lectura; restaurar la sección Contenido anterior.

- [Catálogo escritorio](catalog-information-desktop.png)
- [Catálogo móvil](catalog-information-mobile.png)
- [Legacy escritorio](legacy-information-desktop.png)
- [Legacy móvil](legacy-information-mobile.png)
