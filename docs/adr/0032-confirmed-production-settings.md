# ADR 0032: Diseño confirmado y settings privados de producción

- Estado: propuesto para revisión en #278; no desplegado
- Fecha: 2026-10-18; revisión 2026-10-19
- Evoluciona ADR-0018, ADR-0030 y ADR-0031

## Autoridad

`projects.catalog_design_id` conserva la familia comercial inmutable; el pedido
asociado y su `orders.commercial_snapshot` conservan el alcance confirmado.
`service_requests.commercial_snapshot` solo registra intención/cotización: nunca
se utiliza para autorizar variante, release, opciones o addons.

Se revisaron `OrderScopeSchema`, `buildOrderSnapshot` y el RPC de confirmación: el
contrato comercial vigente no persiste una variante. Ampliarlo exigiría cambiar
cotización/confirmación fuera del cierre operativo de #278. Por eso el operador confirma
explícitamente Tul floral al guardar los primeros settings. Si un pedido conserva
una variante, debe coincidir; no se interpreta su ausencia como una confirmación.
La confirmación queda auditada con actor, revisión, release y variante.

## Configuración privada y presentación del template

`projects.production_settings` es privado y estricto: revisión positiva, release
exacta, variante, paleta, tipografía, foco y UUID de hero autorizado o null para
arte de la release. Extiende el contrato de #296 con selección de asset; no
contiene facts, contenido, contactos, entitlements, URLs, paths, CSS ni fuentes.
El compiler recibe los settings de la release y el único asset seleccionado como
fuentes separadas. Su procedencia ya conserva revisión/fingerprint de settings y
fingerprint de assets. `runtime_draft` sigue siendo salida reemplazable, nunca
input de un editor.

El mapping privado permite únicamente Rosa ceremonial / Tul floral @1. Toda
otra familia comercial queda pendiente sin fallback. Proyectos históricos sin
selección comercial siguen usando el adapter Shared original. No se cambian
releases, snapshots ni schemas de los templates versionados.

Los nuevos proyectos fijan los defaults de la release (`rosa-malva`,
`italianno-playfair`); el panel no ofrece paletas, tipografías ni estilos libres.
Los valores alternativos ya persistidos se conservan y quedan fijos para no
reinterpretar una release existente. La DB impide cambiarlos por llamadas directas.
Solo la fotografía autorizada y su foco se editan después de confirmar.

Los defaults requieren confirmación inicial explícita; regenerar siempre
lee settings persistidos. Cambiar un mapping/default no actualiza proyectos
existentes. No se implementa un sistema genérico de upgrades o rollback.

## Operación y frescura

La acción autenticada exige admin antes de invocar el RPC service-only, que
verifica al actor, el pedido/pago, familia/variante, revisión esperada y media
consentida del mismo proyecto. El guard SQL impide cambiar settings directamente
con un cliente authenticated y valida el objeto cerrado también en DB.

El evento tiene un token monotónico `runtime_revision`. Se lee antes que las
demás fuentes. Cada actualización de fuentes o del ciclo de publicación, incluidas
invalidaciones repetidas, lo incrementa. Actualizar metadatos administrativos
no altera la revisión ni invalida una aprobación. Generar, aprobar y persistir publicación comparan esa revisión.
Así se rechazan cambios durante compilación, aprobación o copia de media. Se
conservan además comparación exacta del candidato, fingerprint y aprobación manual.

Facts/settings, identidad o relación comercial, alcance/precio/pago efectivo,
grants y elegibilidad de solicitud invalidan en su transacción. Notas de pago,
referencias, timestamps y transiciones administrativas equivalentes no invalidan.
Para Rosa, el brief y los assets no seleccionados no son fuentes; para Shared se
conservan sus fuentes de brief y hero/galería. El guard exige consentimiento,
intención hero, MIME publicable y storage path del mismo proyecto.
Las invalidaciones nunca sustituyen `published_runtime`. Copias fallidas o
rechazadas por CAS se compensan con el helper existente.

## Interfaz y capacidades

El panel identifica Rosa/Tul floral, solicita confirmación inicial y permite
seleccionar fotografía y foco center/top/bottom. Cambios sin guardar bloquean
generación/aprobación/publicación; una revisión obsoleta solicita recargar.
Legacy y Shared no muestran controles de Rosa. No se modifica JSX/CSS de la release.

Los servicios efectivos contratados se distinguen de lo que Rosa v1 ejecuta.
Música, galería, sobre animado y RSVP interno siguen sin implementar; el panel
advierte únicamente sobre capacidades contratadas no ejecutables. Los enlaces
seguros de mapas/WhatsApp conservan las validaciones y permisos existentes.

## Publicación y límites

Se mantienen preview autenticado del draft persistido, ruta canónica, vista
pública con proyección explícita, gate comercial y publicación compensada.
Settings nunca entran en la vista pública. La invitación solo proyecta los datos
seguros ya definidos por #296.

Las migraciones `20261018235940_project_production_settings.sql` y
`20261019235343_refine_production_settings_sources.sql` son append-only y requieren
revisión humana antes de integración. La segunda restringe presets nuevos y
refina invalidaciones, sin reescribir settings/snapshots. Deben aplicarse en ese
orden antes de desplegar la aplicación. `supabase/verification/issue_278_preflight.sql`
comprueba columnas, RPC service-only, guards y permisos en modo solo lectura.
Si faltan columnas/RPC, las acciones fallan cerrado con un mensaje operativo;
no se hace fallback ni se considera segura una preview contra ese esquema.
La ruta pública conserva su snapshot y proyección existentes.
Rollback: retirar primero la aplicación dependiente, restaurar funciones/triggers
anteriores y conservar settings/snapshots; ver evidencia de #278.
Solo se verifica en stack local; no autoriza DB alojada, despliegue ni piloto
productivo. Aceptación visual comercial y tiempos reales del operador se
registran aparte de las pruebas automatizadas.

## Actualización de contrato #336 (2026-11-06)

ADR 0034 amplía el cierre: los pedidos nuevos fijan destino, variante y, para Novi,
release exacta en el snapshot existente. No se infieren desde el catálogo ni desde
la demo. La ausencia histórica de esos campos conserva su significado original.
`production_settings` sigue siendo privado y se confirma después del pago; debe
coincidir con la variante/release del pedido. Un pedido explícitamente Astro no
puede guardar ajustes, generar ni publicar mediante Novi. No se migra evidencia
histórica ni se crean presets/media en el cierre comercial.
