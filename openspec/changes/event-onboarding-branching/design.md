# Design: Branching declarativo para onboarding de eventos

## Technical Approach

Mantener `EventFormDefinition` como fuente única y añadir un grafo opcional que
se resuelve después de `dropSupersededFields` y `filterFormDefinition`. Un núcleo
TypeScript puro valida la definición y, dado `answers`, tipo y capabilities,
devuelve la misma ruta en cliente y servidor. El modo sin `edges`
produce la ruta lineal actual y conserva sus labels/testids. El cliente usa el
resultado para render, historial y limpieza; el servidor vuelve a resolverlo,
transforma y llama al RPC.

```text
registry → supersede → capabilities → validateGraph → evaluate
                                      ↓
                         reachable fields / required / review
client store + wizard ───────────────────────────────┐
                                                     ↓
                 server re-evaluate → validate → transforms → RPC v2
```

## Architecture Decisions

| Decisión | Alternativa | Rationale |
|---|---|---|
| `nodes` + `edges` ordenados, DAG versionado | `showWhen` inline o DSL | Destinos, rejoin y validación son explícitos; no hay `eval` ni código ejecutable. |
| Evaluator compartido y puro | Copiar lógica en UI/server | Evita divergencia de required/reachability y permite tests herméticos. |
| Limpieza por diferencia de campos alcanzables | Conservar stale answers o segundo blob | `form_answers` sigue canonical; abandonar una rama no puede afectar transforms/RPC. |
| Metadata de draft aditiva y opt-in | Migración obligatoria inicial | No se necesita auditoría para el MVP; drafts antiguos degradan linealmente. |

## Interfaces / Contracts

En `src/lib/onboarding/types.ts`:

```ts
type BranchValue = string | boolean;
type BranchPredicate =
  | { equals: { field: string; value: BranchValue } }
  | { in: { field: string; values: BranchValue[] } }
  | { all: BranchPredicate[] } | { any: BranchPredicate[] };
type FormNode = { id: string; sectionId: string; terminal?: "revisar" };
type FormEdge = { from: string; to: string; when?: BranchPredicate; priority: number };
type NavigationGraph = { version: number; start: string; review: string; nodes: FormNode[]; edges: FormEdge[] };
type EventFormDefinition = { sections: FormSection[]; graph?: NavigationGraph };
type RouteResult = { path: string[]; current: string; next: string | null; previous: string | null; reachableFieldIds: string[]; terminal: boolean };
```

`validateNavigationGraph` devuelve findings estructurados (missing/dangling,
ciclo, prioridad duplicada, dead-end, review inalcanzable). Predicados leen solo
`AnswersTree` normalizado: valor ausente no satisface una comparación positiva.
`evaluateRoute` selecciona la primera edge válida por `priority`, con límite de
seguridad y sin mutar entradas. `sanitizeReachableAnswers` y
`clearAbandonedAnswers(previous, next)` serán puros y usados por ambos lados.

## Data Flow and Persistence

```text
answer decisive → store commit → evaluate(start) → diff reachable IDs
                                      ├─ clear stale + discard notice
                                      └─ visited history → next screen
submit → server trusted definition/version → route/schema → transforms → RPC
```

El store agrega `route`, `visitedNodeIds` y `discardedFieldIds`, pero no acepta
`activePath` como autoridad. Cambiar tipo/package re-resuelve, limpia y reinicia
historial.
`ReviewScreen` solo recibe `reachableFieldIds` y permite volver al nodo visitado.

No hay migración inicial. Un adaptador de draft local usa
namespace por wizard (`definition id/version`), guardado atómico como un único
JSON y debounce; falla de `localStorage` no interrumpe memoria ni submit. La
rehidratación acepta metadata ausente/versiones viejas y usa fallback lineal.
Una futura persistencia remota puede añadir `definition_id`, `definition_version`
y visited metadata sin duplicar `invitation_config`.

## File Changes

| File | Action | Description |
|---|---|---|
| `src/lib/onboarding/types.ts` | Modify | Grafo, predicados, resultado y metadata opcional. |
| `src/lib/onboarding/graph.ts` | Create | Validator/evaluator/limpieza puros. |
| `src/lib/onboarding/registry.ts` | Modify | Graph lineal compatible y definiciones versionadas. |
| `filter.ts`, `answersSchema.ts`, `transforms.ts` | Modify | Reachability antes de required/submission/proyección. |
| `wizard.ts`, `wizardStore.ts` | Modify | Navegación por nodos, historial, stale cleanup y adapter local. |
| `WizardShell.tsx`, `SectionScreen.tsx`, `ReviewScreen.tsx` | Modify | Pantallas resueltas, hitos, discard alert y anchors. |
| `src/lib/validation/project.ts`, `src/lib/actions/events.ts`, `correction.ts` | Modify | Re-resolución server/admin; rechazo de inalcanzables antes de RPC/write. |
| `src/lib/onboarding/*.test.ts`, wizard tests, integration, `e2e/create-project-draft.spec.ts` | Modify/Create | TDD por contrato, seguridad y UX. |

La UI reutiliza `Field/FieldGroup`, `Alert`, `Progress`, `Card` y `Button` de
shadcn, tokens semánticos y `cn()`. Motion es opcional: `motion/react`, solo
opacity/transform, `AnimatePresence`/focus explícito y `useReducedMotion`; nunca
condiciona contenido, validación o teclado.

## Testing Strategy and Slices

1. **Fundación (<400 líneas)**: RED-GREEN-REFACTOR para tipos, validator,
   predicates, evaluator, linealidad, parity fixtures y stale cleanup.
2. **Wizard (<400)**: store/historial, RHF/review, hitos, foco/aria, reduced
   motion, branch/rejoin y fallback E2E.
3. **Server/admin (<400)**: schema/reachability, transforms, correction,
   pre-RPC rejection, atomicidad/RLS e integración. Cada slice se verifica con
   `pnpm test`; luego lint/tsc y E2E según capa.

## Rollout, Rollback and Open Questions

Desplegar fundación, UI y trust boundary en ese orden; cada slice es revertible.
Rollback: quitar edges/feature flag y conservar ruta lineal, revertir slices en
orden; no borrar metadata ni cambiar grants/RLS. Riesgos altos:
drift de definición server/client, stale answers, cambios de package/type y
definiciones inválidas. Queda por confirmar solo si auditoría/resume remoto es
requisito: si lo es, se añade migración aditiva y version pinning antes de
habilitarlo; no bloquea el MVP local.
