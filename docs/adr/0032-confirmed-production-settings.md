# ADR 0032: Diseño confirmado y settings privados de producción

- Estado: propuesto para revisión en #278; no desplegado
- Fecha: 2026-10-18
- Evoluciona ADR-0018, ADR-0030 y ADR-0031

## Autoridad

`projects.catalog_design_id` conserva la familia comercial inmutable; el pedido
asociado y su `orders.commercial_snapshot` conservan el alcance confirmado.
`service_requests.commercial_snapshot` solo registra intención/cotización: nunca
se utiliza para autorizar variante, release, opciones o addons.

El snapshot de pedido vigente no guarda variante. Por eso el operador confirma
explícitamente Tul floral al guardar los primeros settings. Si un pedido conserva
una variante, debe coincidir; no se interpreta su ausencia como una confirmación.
La confirmación queda auditada con actor, revisión, release y variante.

## Única configuración editable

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

Defaults solo rellenan el formulario de primera confirmación; regenerar siempre
lee settings persistidos. Cambiar un mapping/default no actualiza proyectos
existentes. No se implementa un sistema genérico de upgrades o rollback.

## Operación y frescura

La acción autenticada exige admin antes de invocar el RPC service-only, que
verifica al actor, el pedido/pago, familia/variante, revisión esperada y media
consentida del mismo proyecto. El guard SQL impide cambiar settings directamente
con un cliente authenticated y valida el objeto cerrado también en DB.

El evento tiene un token monotónico `runtime_revision`. Se lee antes que las
demás fuentes. Cada actualización del evento, incluidas invalidaciones repetidas,
lo incrementa. Generar, aprobar y persistir publicación comparan esa revisión.
Así se rechazan cambios durante compilación, aprobación o copia de media. Se
conservan además comparación exacta del candidato, fingerprint y aprobación manual.

Los triggers de facts/brief/assets existentes siguen invalidando. Settings,
identidad/relación comercial, estado/precio/alcance del pedido, pagos, grants y
estado de solicitud también invalidan aprobación en su transacción. Las
invalidaciones nunca sustituyen `published_runtime`. Copias fallidas o rechazadas
por CAS se compensan con el helper existente.

## Personalización y advertencias

Solo dos paletas, dos conjuntos tipográficos, foco center/top/bottom y un hero
consentido. La secuencia depende de facts: recepción con ceremonia opcional.
No cambia familia ni se reinterpretan preferencias creativas. El panel explica
que brief creativo no altera la receta y que música, galería, sobre animado y
Novi RSVP no son ejecutables en Rosa v1. El compiler conserva sus validaciones y
omisiones de contenido, mapas y RSVP sin payload/entitlement/soporte.

## Publicación y límites

Se mantienen preview autenticado del draft persistido, ruta canónica, vista
pública con proyección explícita, gate comercial y publicación compensada.
Settings nunca entran en la vista pública. La invitación solo proyecta los datos
seguros ya definidos por #296.

La migración es append-only y requiere revisión humana antes de integración.
Solo se verifica en stack local; no autoriza DB alojada, despliegue ni piloto
productivo. Aceptación visual comercial y tiempos reales del operador se
registran aparte de las pruebas automatizadas.
