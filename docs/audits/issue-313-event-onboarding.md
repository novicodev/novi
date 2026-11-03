# #313 — Primera entrega: auditoría y propuesta

> Registro histórico anterior a implementación. La decisión posterior del usuario establece una definición por tipo de evento y nuevos documentos con first-communion. Los tres modos admitidos son ceremonia, recepción y ambos. Los pendientes actuales están en issue-313-migration-notes.md.

Base inspeccionada: origin/main `feb5abd` (2026-11-03). Auditoría estática; no implica prueba E2E ni comprobación de base alojada.

## Contratos vigentes

- `src/lib/onboarding/types.ts`: EventFormDefinition y EVENT_TYPES; solamente boda, xv, cumpleanos y otro. `first-communion` todavía no es una identidad admitida.
- `registry.ts`, `filter.ts`, `graph.ts`, `wizard.ts` en ese directorio: base + deltas, reemplazo de campos, filtros de capacidades, evaluación de recorrido y validación por sección. Reutilizar esta base de #51/#53.
- `answersSchema.ts`: validación derivada de definiciones, permisiva para guardados parciales; no equivale a validación de completitud. Su superconjunto no incluye todavía hechos de Comunión.
- `transforms.ts`, `correction.ts`, `commit.ts`: normalización y proyección de answers. Extenderlos sin introducir otra persistencia de brief.
- `src/app/request/page.tsx` y `RequestForm.tsx`: adquisición comercial; no es hoy el wizard de producción. El plan `openspec/changes/private-request-project-onboarding/plan.md` documenta la separación solicitud → conversión administrativa → onboarding privado.
- `src/lib/actions/project-onboarding.ts`: lectura de form_answers, guardado corregido, contexto comercial autorizado y validación al finalizar. La definición de producción se resuelve con catalogDesignId. Debe conservarse el control del servidor.
- `src/lib/onboarding/production.ts`: vista de captura sobre los mismos answers; los IDs de sus tres secciones y productionSteps siguen nombrados xv incluso para otros tipos. Sus listas explícitas de campos requieren adaptación para que no pierdan los nuevos hechos.
- `src/lib/validation/service-request.ts` y los tipos de RequestForm: enumeraciones limitadas a los cuatro tipos actuales. Agregar una tarjeta sola no habilita la vertical.

## Luz de Gracia y gaps comprobados

- `src/lib/portfolio/catalog.ts`: Luz tiene requestEnabled=false y requestEventTypes vacío. `src/lib/commercial/configuration.ts` rechaza su configuración comercial.
- `src/invitations/templates/luz-de-gracia/v1/compile.ts`: recibe una proyección factual explícita y sintética; su comentario asigna a #313 el mapeo operacional. Acepta evento otro/other, no first-communion.
- `schema.ts` de la release exige publicFacts.event.type=other. Hay un desajuste de vocabulario entre la identidad pedida y el contrato actual; no debe resolverse convirtiendo silenciosamente solicitudes a otro.
- `manifest.ts`: soporta countdown y capacidades RSVP/gestión; no declara foto, música o galería. El schema limita assets a cero. No activar esos addons por existir en el formulario base.
- Los contratos existentes distinguen capacidades comerciales y capacidades del runtime; se requiere una adaptación explícita y comprobada, no comparar strings entre ambos vocabularios sin resolver autorización.

## Propuesta mínima, pendiente de decisión

1. Mantener el único registry/evaluador. Añadir delta first-communion con nombre, ceremonia obligatoria (fecha/hora/iglesia/ubicación), toggle de recepción y sus propios fecha/hora/lugar/ubicación condicionales. Padres/padrinos/mensaje opcionales; no heredar preguntas XV.
2. Extender enumeraciones y validación comercial/catálogo de forma coordinada. Mantener Luz cerrada comercialmente hasta verificar resolución servidor de diseño/release y entitlements.
3. Derivar captura, edición, revisión y validación final de la misma definición alcanzable; guardados parciales siguen permitidos. Rechazar completitud inválida en servidor.
4. Añadir proyección explícita de answers hacia CompileLuzInput conservando revisiones/fingerprints y lifecycle existentes. Probar ceremonia sola y recepción completa con fixtures sintéticos.
5. Auditar CHECKs, RPCs de solicitud/conversión/guardado y grants antes de redactar una migración aditiva. No se ha determinado todavía el conjunto SQL exacto; no aplicar migraciones ni modificar datos existentes.
6. Cubrir resolución/branching/schemas negativos y regresiones boda/XV; luego integración local de permisos y persistencia, E2E privado y QA móvil/teclado. Gates: lint, typecheck, test, build más suites afectadas.

## Decisión necesaria antes de modificar contratos

Acordar el vocabulario público versionado: incorporar first-communion a publicFacts y evolucionar Luz manteniendo lectura de artefactos other existentes, o conservar other en esa release mediante un mapeo explícito documentado mientras first-communion permanece como identidad de negocio. No cambiar silenciosamente el contrato estricto de una release publicada.

Esta entrega no implementa la vertical ni satisface los restantes criterios de aceptación. No se ejecutaron tests de aplicación porque solo se añade documentación.
