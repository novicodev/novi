# Proposal: Branching declarativo para onboarding de eventos

## Intent
El onboarding es declarativo en contenido, tipo y capabilities, pero lineal. Se necesita preguntar solo lo relevante mediante navegación condicional segura, sin duplicar `form_answers` ni `invitation_config`.

## Scope
### In Scope
- Grafo versionable y acíclico: `start`, terminal `revisar`, edges ordenados y predicados cerrados (`equals`, `in`, `all`, `any`).
- Evaluator que devuelve ruta, navegación y campos alcanzables; limpieza al abandonar una rama.
- Integración con registry, filtro, Zustand, wizard, review, validación server-side y RPC.
- UX accesible: hitos, historial real, aviso de descarte y Motion opcional en opacity/transform con `useReducedMotion`.

### Out of Scope
Loops, múltiples eventos, editor de grafos, DSL/`eval`, analytics, recursos C/D, rediseño del editor y cambios a `RequestForm`.

## Capabilities
### New Capabilities
- `event-onboarding-branching`: definición, validación y evaluación de rutas.
### Modified Capabilities
- `event-onboarding`: registry y validación resuelven rutas.
- `public-event-onboarding`: wizard/review recorren branches preservando anchors.
- `event-management`: política de respuestas fuera de ruta en corrección admin.
- `commercial-hierarchy`: RPC v2 conserva seguridad/atomicidad con re-resolución.

## Approach
Mantener `EventFormDefinition` como source of truth y añadir nodos/edges namespaced y `version`. Pipeline: registry → filtro → evaluator. El cliente lo usa para UX; el servidor lo repite y jamás confía en `activePath`. Solo campos alcanzables son required/enviables. Cambiar una decisión elimina la rama inválida. Sin edges equivale al wizard actual.

No habrá migración inicial: `form_answers` sigue canonical/privado e `invitation_config` derivada. `definition_id/version` o visited metadata requerirán migración aditiva posterior. Drafts antiguos usan fallback lineal.

## Affected Areas
Onboarding libs, `wizardStore`, wizard screens, server validation/actions, admin correction, tests y deltas OpenSpec.

## Alternatives
Se descartan `showWhen` inline (navegación implícita), motor externo (dependencia/superficie de ejecución) y branching solo por tipo/capability. Se elige grafo cerrado por testabilidad y fallback.

## Risks
| Riesgo | Mitigación |
|---|---|
| stale answers/required divergente | reachable IDs, limpieza y evaluator compartido |
| ciclos, dead ends, ambigüedad | validator DAG, prioridad explícita, terminal alcanzable |
| definición/datos evolucionan | versionado/fallback; metadata solo aditiva |
| review >400 líneas | tres slices stacked-to-main; `ask-always` antes de exceder |

## Documentation Impact
- [x] Actualizar README de invitaciones y ADR-0008 con rutas/no duplicación.
- [x] Sin otros documentos.

## Rollback Plan
Desactivar edges y mantener definición lineal; revertir slices en orden. Retirar lectura/escritura de metadata sin borrar columnas. No modificar grants/RLS ni eliminar `form_answers`.

## Success Criteria
- [ ] Igual definición/version + answers + capabilities produce igual ruta.
- [ ] Camino conserva anchors/e2e y `RequestForm`.
- [ ] Rama abandonada nunca llega a RPC/transforms; servidor rechaza campos inalcanzables.
- [ ] Evaluator unitario, submit/RLS y branch/rejoin E2E pasan con `pnpm test`.
- [ ] Cada slice incluye forecast y queda bajo 400 líneas.
