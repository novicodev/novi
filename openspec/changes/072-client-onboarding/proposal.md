# Proposal: Onboarding continuo del cliente

## Intent

Convertir `/request` en un único flujo: **Event intake → Design brief → Assets → Review → Project**. Hoy brief/uploads son admin-only; mezclar blobs rompería ADR-0008/0009.

## Scope

### In Scope
- `ProjectBriefDefinition` **V2 versionado**, separado de `EventFormDefinition`, con preferencias visuales, paleta, tipografía, referencias, deseados/evitar y estilo libre; Zod estricto.
- Wizard **linear-append** para brief/assets, preservando branching, back-navigation y review.
- Crear Project/Event/Brief/Activity atómicamente con `form_answers` y `content` separados; assets bajo `projects/{projectId}/` con límites server-side.
- Tests unitarios, Supabase (RPC/Storage/RLS) y E2E.

### Out of Scope
- Generación automática de invitación, segundo wizard, brief ramificable, colaboración/realtime, memberships/RBAC por proyecto o conversión `service_request → project`.

## Capabilities

### New Capabilities
- `client-project-onboarding`: flujo cliente, brief V2, assets, review y creación.

### Modified Capabilities
- `project-brief`: definición V2 y escritura inicial desde onboarding.
- `project-workspace`: creación conserva separación y estados independientes.
- `project-collaboration`: uploads cliente con containment y límites.
- `public-event-onboarding`: pasos/review ampliados sin alterar `EventFormDefinition`.
- `event-onboarding`: submit conserva answers y re-resolución server-side.

## Approach

Adoptar V2 en registry TypeScript (V1 resoluble) y añadir `brief` → `assets` → `revisar` fuera de `NavigationGraph`. Metadatos en Zustand/localStorage; archivos en memoria/FormData. El servidor valida todo, crea atómicamente y elimina objetos si falla metadata. RLS deny-by-default: nunca abrir `project-assets` a `anon`; gate server-side y grants explícitos.

## Affected Areas

| Área | Impacto |
|---|---|
| `src/lib/project-brief`, wizard, actions | V2, UI, review, submit |
| `supabase/migrations/*` | RPC/metadata, RLS/grants |
| tests + `openspec/` | contratos y regresiones |

## Risks

| Riesgo | Mitigación |
|---|---|
| Uploads bloquean submit | Máximo 5×10 MB, secuencial y con feedback |
| JSON heterogéneo | Zod strict, maxItems/maxLength y vocabularios cerrados |
| Fuga/IDOR en Storage | Prefijo `projects/{id}/`, gate previo, RLS/grants explícitos, sin anon |
| PR >400 líneas | Stacked-to-main por slices; `ask-always` antes de exceder |

## Rollback Plan

Feature flag/fallback al wizard actual; detener V2/uploads sin borrar V1/datos. Revertir RPC/acciones/UI y conservar migraciones aditivas. Tras verificar dependencias, retirar policies/grants/RPC nuevos; no eliminar filas ni tocar `events/{eventId}/...`. Restaurar RLS y ejecutar tests.

## Documentation Impact

- [ ] No changes required
- [x] ADR: `docs/adr/0010-onboarding-cliente-continuo.md` — V2, linear-append y seguridad.
- [x] Feature docs: `features/projects/README.md`, `features/invitations/README.md` — flujo y límites.

## Dependencies

- Supabase local para RPC, Storage, migraciones y RLS.

## Success Criteria

- [ ] `/request` completa intake, brief, assets, review y Project.
- [ ] `EventFormDefinition`/`form_answers` siguen separados del brief.
- [ ] Validación/ruta server-side rechaza entradas inválidas; RLS no expone datos a anon/no-admin.
- [ ] Assets quedan bajo `projects/{projectId}/`; fallos no dejan objetos/filas parciales.
- [ ] Pasan `pnpm test`, integración, E2E, `pnpm tsc --noEmit`, lint y build.
