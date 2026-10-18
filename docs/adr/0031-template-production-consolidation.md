# ADR 0031: Producción mediante templates React versionados

- Estado: aceptado para esta refactorización por instrucción del propietario; sin despliegue
- Fecha: 2026-10-18
- Seguimiento: #133, #296, PR #297 y operación #278
- Evoluciona ADR-0030; las decisiones históricas no se reescriben

Novi produce invitaciones desde implementaciones React reutilizables con identidad
exacta `template@version`. Cada diseño posee composición, CSS, presets y reglas
permitidas. El runtime comparte fuentes autorizadas, validación, assets,
previews, aprobación, publicación y servicios de invitados. No intenta diseñar
invitaciones combinando layouts arbitrarios.

## Alcance implementado

`src/invitations/templates/<id>/vN/` sustituye `implementations/` como hogar de
Rosa y Shared. Rosa consume directamente `runtime/compiler/canonical.ts`, sin
importar otro template ni fabricar un brief. Shared conserva su compilador dentro
de su versión. Los imports del registro son literales y las releases exactas;
no se introducen plugins, descubrimiento de archivos ni fallback a latest.

Los helpers de countdown, RSVP, invitado, música y motion viven en el Kit. Las
vistas exclusivas de Editorial permanecen locales. Desaparecen los reexports de
Countdown/Reveal, Elegante, InviteBlock/DetailsCards sin consumidores y la vista
de decoraciones genérica sin consumidores que duplicaba la de Shared.

La gramática CompositionPlan/SectionFrame, layouts y resolución visual de Shared
permanecen para sus contratos actuales. No son requisitos para Rosa ni para nuevos
templates. No se amplía ese motor para representar diseños nuevos. Mover todo su
vocabulario persistido en esta entrega añadiría riesgo sin retirar un consumidor.

## Legacy verificado, no compatibilidad especulativa

La auditoría encontró referencias persistidas y dependencias operativas reales;
no autoriza retirar todos los renderizadores legacy. Basic y Editorial, su
registro/editor/composición y sus regresiones quedan en `invitations/legacy/`.
No hay shim en los paths antiguos. El registro legacy sigue siendo un contrato
separado, porque su identidad y formato publicado no equivalen a una release
runtime. Fusionarlos inventaría una compatibilidad incorrecta.

Elegante no tenía eventos ni entrada en el catálogo alojado consultado y solo
repetía Basic con otro wrapper/preset. Se retiran renderer, defaults, controles,
registro y E2E específico. La UI/acción/schema de creación de eventos sin
consumidores también se retiran; el E2E cubre edición y publicación existentes. No se modifican CHECK históricos.

Ver [evidencia y limpieza de datos pendiente](../audits/invitation-template-consolidation.md).

## Límites y entrega

No se migran snapshots, columnas, RLS ni contratos JSON. No se tocan demos Astro,
assets versionados ni deployments. El pipeline público continúa gobernado por
`project_mode` y el snapshot validado; un runtime inválido nunca cae a legacy.

La consolidación parte de #297 y se entrega dentro de ese mismo PR. Su revisión
técnica y la aceptación visual del diseño permanecen como gates separados.
#278 mantiene selección comercial confiable, settings revisionados y el journey
del operador. No se habilita Rosa operativamente solo por mover sus archivos.
La aceptación visual y el piloto productivo siguen pendientes; esta entrega se
valida localmente. La retirada del resto de legacy requiere clasificar las
referencias encontradas y una decisión explícita sobre sus consumidores.
