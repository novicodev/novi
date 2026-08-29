# Tasks: event-onboarding — Canonical declarative event-info capture

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~900–1100 total (WU-1 ~380–450 · WU-2 ~320–380 · WU-3 ~230–280) |
| 400-line budget risk | High (total ≫ 400; WU-1 borderline) |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 (Fundación) → PR 2 (Wizard) → PR 3 (Admin), each to main |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

*Decision note: `Yes` driven by delivery strategy `ask-always` (orchestrator confirms before apply); 3 slices already user-confirmed in proposal. Each PR merges to main in order (stacked-to-main); monitor changed lines before each PR (WU-1 closest to 400).*

### Suggested Work Units

| Unit | Goal | Likely PR | Est. lines | Depends on | Verify |
|------|------|-----------|-----------|------------|--------|
| WU-1 Slice 1 — Fundación | onboarding lib + 3 migrations + createProjectDraft v2 (legacy branch) | PR 1 → main | ~380–450 | — | `pnpm test` + `test:integration` |
| WU-2 Slice 2 — Wizard público | wizard + shadcn + delete ProjectForm + drop legacy branch | PR 2 → main | ~320–380 | WU-1 | `pnpm test` + `test:e2e` |
| WU-3 Slice 3 — Corrección admin | ProjectEventCorrection + correctProjectEventAnswers + e2e | PR 3 → main | ~230–280 | WU-1, WU-2 | `test:integration` + `test:e2e` |

## WU-1 · Slice 1 — Fundación (PR 1)

Files: `src/lib/onboarding/{types,registry,filter,transforms,answersSchema}.ts` (new) · `src/lib/validation/project.ts`, `src/lib/actions/events.ts` (mod) · `supabase/migrations/20260829000017..19` (new) · unit + integration tests.
Tests RED→GREEN: registry/filter/transforms/answersSchema hermetic unit → migration idempotency + no-fuga + RPC v2 integration.
Deps: none (pure lib first; ProjectForm alive via legacy branch).

- [x] 1.1 `src/lib/onboarding/types.ts` — `EventType`, `FormControlType`, `FormField{id,label,control,options?,required?,placeholder?,help?,maxLength?,capability?,mapsTo?}`, `FormSection`, `EventFormDefinition`, `AnswersTree`, `CAPABILITY_IDS` `as const` (event-onboarding R1; D1/D4).
- [x] 1.2 `src/lib/onboarding/registry.ts` — `baseEventFormDefinition` (section `event` A + `content` B) + `eventTypeDeltas.boda` (coupleNames, ceremonyInfo) + `getEventFormDefinition` merge puro (R1).
- [x] 1.3 `src/lib/onboarding/registry.test.ts` — RED: boda merges base+delta; unknown type → base unchanged (R1.1/R1.2).
- [x] 1.4 `src/lib/onboarding/filter.ts` — `filterFormDefinition(def, capabilities)`: gated present→visible, absent→hidden, ungated→visible, unknown IDs ignored deterministically (R2; package-catalog R1; D4).
- [x] 1.5 `src/lib/onboarding/filter.test.ts` — RED: hidden without capability, same def across tiers, `features` never gates, unknown ID ignored (R2.1/R2.2 + package-catalog scenarios).
- [x] 1.6 `src/lib/onboarding/transforms.ts` — `answersToEventColumns`, `answersToInvitationConfig(answers, defaultConfig)` (`updateSection` semantics), `normalizeAnswers`, `legacyToAnswers` — all pure (R4; D5).
- [x] 1.7 `src/lib/onboarding/transforms.test.ts` — RED: cols+projection mapping, hermetic byte-identical, empty answers→default, `legacyToAnswers` (R4.1/R4.2).
- [x] 1.8 `src/lib/onboarding/answersSchema.ts` — `buildAnswersSchema(def)` + `EventFormAnswersSchema`: every key optional, strict when present (trim/maxLength/no-markup; `guestCount` `/^\d{1,5}$/`) (R5; D6).
- [x] 1.9 `src/lib/onboarding/answersSchema.test.ts` — RED: valid tree parses; capability-hidden key absent never blocks; invalid guestCount/date rejected.
- [x] 1.10 `supabase/migrations/20260829000017_events_form_answers.sql` — `form_answers jsonb NOT NULL DEFAULT '{}'` + revoke select table-level + re-grant column-by-column WITHOUT form_answers (00006 pattern; `published_invitations` view untouched) (event-management R1; CHAR-002).
- [x] 1.11 `supabase/migrations/20260829000018_packages_capabilities.sql` — `capabilities jsonb NOT NULL DEFAULT '[]'` + idempotent seed Básico `["rsvp"]` / Premium `["rsvp","hosts","dress_code","gifts"]` (commercial-hierarchy R1; D4).
- [x] 1.12 `supabase/migrations/20260829000019_rpc_create_project_draft_v2.sql` — `+p_form_answers jsonb DEFAULT '{}'`, `drop function` v1 signature, insert `form_answers`, `events.template = v_template_ref` (template fix), SECURITY INVOKER + `search_path`, revoke anon/public + grant service_role/authenticated re-verified, transaction + 23505 retry intact, rollback comment (commercial-hierarchy R2; event-management R3; D7).
- [x] 1.13 `src/lib/validation/project.ts` — `CreateProjectDraftSchema` v2: discriminated union `answers` XOR legacy `event`+`invitationConfig`; `buildProjectDraftRpcParams` v2 (+`p_form_answers`); legacy helpers kept (R5; D7).
- [x] 1.14 `src/lib/validation/project.test.ts` — RED: v2 union accepts answers tree, rejects both branches, legacy payload → v1 params + `p_form_answers`.
- [x] 1.15 `src/lib/actions/events.ts` — `createProjectDraft` v2: guards intact (honeypot, idempotencyKey, rate-limit fingerprint, `assertLocalNoviStack`), validate `EventFormAnswersSchema`, transforms server-side, `InvitationConfigSchema` strict boundary, RPC v2; legacy branch byte-identical (R5; D7).
- [x] 1.16 `tests/integration/event-onboarding.test.ts` — RED: migrations idempotent (form_answers ×2, seed ×2), anon `form_answers` 42501 + view no-projection, RPC v2 atomicity + `form_answers` persisted + `events.template='editorial-calida-v1'` + anon denied + `prosecdef=f` + 23505 rollback (event-management R1/R3, commercial-hierarchy R2 scenarios).
- [x] 1.17 Gates: `pnpm test` + `test:integration` green, `pnpm lint`, `pnpm tsc --noEmit`; existing `create-project-draft.spec.ts` still green (legacy branch).

## WU-2 · Slice 2 — Wizard público (PR 2)

Files: `src/stores/wizardStore.ts` (new) · `src/app/request/wizard/{WizardShell,TypeScreen,SectionScreen,ReviewScreen,AnswerField,SuccessView}.tsx` (new) · `src/components/ui/*` (shadcn add) · `src/app/request/page.tsx`, `src/lib/validation/project.ts`, `src/lib/actions/events.ts` (mod) · `src/app/request/ProjectForm.tsx` (delete) · `e2e/create-project-draft.spec.ts` (mod).
Tests RED→GREEN: wizardStore unit (back-nav) → e2e in-slice anchors; RequestForm regression untouched.
Deps: WU-1.

- [x] 2.1 `src/components/ui/*` — shadcn add card/input/textarea/label/select/toggle-group/field (shadcn skill; verify base-ui rules).
- [x] 2.2 `src/stores/wizardStore.ts` — zustand draft store (pattern editorStore): eventType, customer, packageId/templateId, answers; back-nav preserves; `wizardStore.test.ts` RED: back then forward keeps answers, hidden field never in tree (public R3/R4).
- [x] 2.3 `src/app/request/wizard/WizardShell.tsx` — mount `packages(id,name,price,capabilities)` fetch (anon catalog read) + templates via `package_templates`; default package = cheapest; conceptual nav state machine (no "Paso N" copy); email early-capture → `fingerprintSource` (D2/D3; ADR-0008 #5).
- [x] 2.4 `src/app/request/wizard/TypeScreen.tsx` — 5 visual cards Boda/Cumpleaños/XV/Bautizo/Otro, testids `type-card-*`; Bautizo = alias `otro`; sets eventType → `getEventFormDefinition` (public R1; D1).
- [x] 2.5 `src/app/request/wizard/SectionScreen.tsx` + `AnswerField.tsx` — RHF per section + manual `safeParse` (per-section required UX); renders `filterFormDefinition(def, capabilities)` result; hidden fields absent from tree (public R2/R4; D6).
- [x] 2.6 `src/app/request/wizard/ReviewScreen.tsx` — summary + `package-select`/`template-select` (junction-limited) + "Crear proyecto"; package change re-filters summary; final validation re-runs (per-section + `EventFormAnswersSchema`) (public R5; D3).
- [x] 2.7 `src/app/request/wizard/SuccessView.tsx` — `draft-success`/`draft-slug`/`draft-link` parity with ProjectForm current view (public R5.2).
- [x] 2.8 `src/app/request/page.tsx` — replace `ProjectForm` with `WizardShell`; `RequestForm` untouched (public R6; proposal D4).
- [x] 2.9 `src/lib/validation/project.ts` + `src/lib/actions/events.ts` — drop legacy branch (answers-only union; `legacyToAnswers` still used by tests only) (D7 Slice 2).
- [x] 2.10 Delete `src/app/request/ProjectForm.tsx` (revertible with 2.9 together; public R6.1).
- [x] 2.11 `e2e/create-project-draft.spec.ts` — in-slice anchors: `type-card-*` → "Tu evento" (contact) → "Información" → "Revisar" package/template → "Crear proyecto" → `draft-success` + slug 404; assert `RequestForm` still renders (public R6.3).
- [x] 2.12 Gates: `pnpm test` + `test:e2e` green, `pnpm lint`, `pnpm tsc --noEmit`; `request-form.test.tsx` unchanged.

## WU-3 · Slice 3 — Corrección admin mínima (PR 3)

Files: `src/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection.tsx` (new) · `edit/page.tsx`, `src/lib/actions/events.ts` (mod) · `e2e/admin-correct-project-event.spec.ts` (new) · integration tests.
Tests RED→GREEN: integration `correctProjectEventAnswers` (both blobs consistent) → e2e correction flow.
Deps: WU-1, WU-2.

- [x] 3.1 `edit/page.tsx` — branch: `event.project_id` → `ProjectEventCorrection`; else editor intact; template via `events.template` with fallback join `projects.template_id → templates.definition_ref` (invitation-editor R1.2; D8).
- [x] 3.2 `ProjectEventCorrection.tsx` — read-only `form_answers` view (empty-state if `'{}'` — pre-onboarding drafts degrade), editable structured (celebrant/date/time/location) + answers B via shared `AnswerField`, "Guardar corrección"; `invitation_config` read-only derived display (invitation-editor R1/R2; D8; ADR-0008 #3).
- [x] 3.3 `src/lib/actions/events.ts` — `correctProjectEventAnswers(eventId, answers)`: admin-gated (`getAuthorizedClient`), `EventFormAnswersSchema`, SAME transforms, atomic UPDATE `{form_answers, celebrant, date, time, location, invitation_config}` (transform-only writer; invitation-editor R1.3/R2; D8).
- [x] 3.4 `tests/integration/event-onboarding.test.ts` — +suite: correction guestCount 50→120 → transform re-derives config; both blobs consistent; atomic update (invitation-editor R1.1).
- [x] 3.5 `e2e/admin-correct-project-event.spec.ts` — admin opens project event, corrects guestCount, saves, derived config verified (invitation-editor R1.1; D8 sequence).
- [x] 3.6 Gates: `pnpm test` + `test:integration` + `test:e2e` green, `pnpm lint`, `pnpm tsc --noEmit`.

## Final gates (all PRs)

- [x] 4.1 `package.json` unchanged — no new deps (`@hookform/resolvers` NOT added) (design Testing Strategy).
- [x] 4.2 Docs hygiene per doc-review: `features/invitations/README.md` L139 `Event` core-type staleness only if file touched (optional) — file not touched by WU-3.
- [x] 4.3 Rollback sanity per PR: migrations additive (17/18; 19 rollback comment restores v1 signature + grants); wizard revert restores ProjectForm with legacy branch; Slice 3 standalone revert (page branch additive — legacy editor intact; new action + panel + tests removed by revert).
- [x] 4.4 Full sweep: `pnpm test` + `test:integration` + `test:e2e` + `pnpm lint` + `pnpm tsc --noEmit` + `pnpm build` (via e2e webServer).