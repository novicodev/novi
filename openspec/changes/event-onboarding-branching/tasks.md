# Tasks: Branching declarativo para onboarding de eventos

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 900–1,150 total; cada slice 280–380 |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 Foundation → PR 2 Wizard → PR 3 Server/admin |
| Delivery strategy | ask-always (equivale a ask-on-risk) |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

La decisión requerida es confirmar tres PRs apilados hacia `main`; no iniciar `sdd-apply` hasta confirmación.

### Suggested Work Units

| Unit | Goal | Likely PR | Rollback |
|------|------|-----------|----------|
| 1 | Contrato, DAG y evaluator puros con tests | PR 1 | Revertir `types/graph/registry` |
| 2 | Store, wizard, review y UX accesible | PR 2 (sobre PR 1) | Desactivar edges; conservar wizard lineal |
| 3 | Trust boundary server/admin, RPC e integración | PR 3 (sobre PR 2) | Revertir validación; no tocar grants ni columnas |

## Phase 1: Foundation / Core Contract (PR 1)

- [x] 1.1 **RED:** en `src/lib/onboarding/graph.test.ts`, fijar fixtures de DAG válido/lineal, predicados cerrados, ciclo, dangling, prioridad duplicada, dead-end y review inalcanzable.
- [x] 1.2 **GREEN:** modificar `src/lib/onboarding/types.ts`; crear `graph.ts` con `validateNavigationGraph`, `evaluateRoute`, `sanitizeReachableAnswers` y `clearAbandonedAnswers`, puros y deterministas.
- [x] 1.3 **REFACTOR:** ajustar `registry.ts`, `filter.ts`, `answersSchema.ts` y `transforms.ts` para resolver tras supersede/capabilities y mantener fallback sin edges. Aceptación: solo campos visibles/alcanzables son required/enviables.
- [x] 1.4 Entregar PR 1 con `pnpm test`, `pnpm lint` y `pnpm tsc --noEmit`; commit `feat(onboarding): add versioned branching evaluator`.

## Phase 2: Wizard / Public UX (PR 2)

- [x] 2.1 **RED:** ampliar `src/stores/wizardStore.test.ts`, `src/lib/onboarding/wizard.test.ts` y `wizard-screens.test.tsx` para history, rejoin, stale cleanup, draft fallback y reduced motion.
- [x] 2.2 **GREEN:** modificar `wizardStore.ts` y `wizard.ts` para `route`, `visitedNodeIds`, `discardedFieldIds`, namespaces de draft y guardado atómico/debounced no bloqueante.
- [x] 2.3 **GREEN:** modificar `WizardShell.tsx`, `SectionScreen.tsx` y `ReviewScreen.tsx` para conceptos/anchors existentes, hitos, Back real, alerta de descarte, foco/ARIA y Motion solo opacity/transform con `useReducedMotion`.
- [x] 2.4 **REFACTOR/VERIFY:** ampliar `e2e/create-project-draft.spec.ts` para branch/rejoin, cambio decisivo, review y fallback lineal; ejecutar `pnpm test` y `pnpm test:e2e`. Commit `feat(onboarding): navigate resolved branches`.

## Phase 3: Server / Admin Trust Boundary (PR 3)

- [x] 3.1 **RED:** añadir casos en `src/lib/validation/project.test.ts`, `src/lib/actions/events.test.ts`, `correction.test.tsx` y `tests/integration/rpc-create-project-draft.test.ts` para tampered path, unreachable fields, atomicidad/RLS y drafts antiguos.
- [x] 3.2 **GREEN:** modificar `src/lib/validation/project.ts`, `src/lib/actions/events.ts` y `src/lib/onboarding/correction.ts` para re-resolver definición/version desde `start`, filtrar answers, transformar y rechazar antes de RPC/write.
- [x] 3.3 **GREEN/REFACTOR:** verificar RPC v2 conserva `form_answers` canonical, proyección derivada, SECURITY INVOKER y grants; no crear migración inicial. Admin muestra configuración derivada y estado raw vacío.
- [x] 3.4 Ejecutar `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm lint`, `pnpm tsc --noEmit` y `pnpm build`; commit `feat(onboarding): enforce server route trust boundary`.

## Rollback

Revertir PRs en orden 3→2→1, o retirar edges/flag para fallback lineal. No borrar metadata, `form_answers`, columnas ni grants.

## Phase 4: VERIFY Corrections (focused follow-up)

- [x] 4.1 **RED/GREEN/REFACTOR:** preserve `graph` metadata through supersede filtering and add the regression test.
- [x] 4.2 **RED/GREEN/REFACTOR:** register the concrete boda large/intimate branch with a content rejoin; cover both routes, decisive-answer cleanup, and the production submit boundary across the appropriate unit, integration, and E2E tests.
- [x] 4.3 **VERIFY:** investigate `published-isolation.spec.ts:43`; repeated failure is toast timing unrelated to onboarding branching, so document it without changing unrelated code.
