# Apply Progress — event-onboarding

**Status (cumulative)**: WU-1 17/17 + hardening (PR 1 merged `2334a24`). WU-2 12/12 (PR 2 merged `69b23d6`). WU-3 6/6 complete + final gates 4.1–4.4 closed. **PR-3 fresh-context review hardening batch: 2/2 fixes applied (commit `8c3cc01`)**. Strict TDD RED→GREEN per change. All gates green.
**Branch**: `feat/event-onboarding` — 3 stacked PRs to main: #52 (WU-1, merge `2334a24`) → #54 (WU-2, merge `69b23d6`) → #56 (WU-3 + hardening, merge `ad08019`).
**Reconstructed at archive**: the file was never committed during apply (verify W1); this record is rebuilt from the cumulative Engram evidence (topic `sdd/event-onboarding/apply-progress`, 5 revisions) and verified against the merged-main tree by `sdd-verify` (all referenced test files exist and pass).

## WU-1 (Slice 1 — Fundación) — complete, PR 1 merged `2334a24` — 17/17

Registry/filter/transforms/answersSchema hermetic unit + 3 migrations (form_answers CHAR-002, packages capabilities, RPC v2 w/ template fix) + createProjectDraft v2 (legacy branch) + integration suite.

| Task | Test File | Layer | RED | GREEN |
|------|-----------|-------|-----|-------|
| 1.1–1.2 types + registry | registry.test.ts | Unit | ✅ | ✅ 7/7 |
| 1.3 registry merge (base+delta, unknown→base) | registry.test.ts | Unit | ✅ | ✅ (same file) |
| 1.4–1.5 filterFormDefinition (gated/ungated/unknown/same-def) | filter.test.ts | Unit | ✅ | ✅ 18/18 |
| 1.6–1.7 transforms (cols+config mapping, hermetic byte-identical, empty→default, legacyToAnswers) | transforms.test.ts | Unit | ✅ | ✅ 17/17 |
| 1.8–1.9 EventFormAnswersSchema (valid tree, hidden-absent never blocks, invalid guestCount/date) | answersSchema.test.ts | Unit | ✅ | ✅ 13/13 |
| 1.10–1.12 migrations 00017/18/19 (idempotent, no-fuga, RPC v2, template fix, grants) | event-onboarding.test.ts | Integration | ✅ | ✅ |
| 1.13–1.14 CreateProjectDraftSchema v2 (answers XOR legacy, params v2) | project.test.ts | Unit | ✅ | ✅ |
| 1.15 createProjectDraft v2 (guards intactos, transform server-side, strict boundary, legacy branch) | events.test.ts | Unit | ✅ | ✅ |
| 1.16 integration (idempotency ×2, anon 42501 + view no-projection, RPC atomicity + template + prosecdef=f + rollback 23505) | event-onboarding.test.ts | Integration | ✅ | ✅ |
| 1.17 Gates | — | — | — | ✅ all |

## WU-2 TDD Cycle Evidence (Slice 2 — Wizard público) — complete, PR 2 merged `69b23d6` — 12/12

| Task | Test File | Layer | RED | GREEN |
|------|-----------|-------|-----|-------|
| 2.1 shadcn add (9 components: card, input, textarea, label, select, toggle-group, toggle, field, separator) | — (base-ui verified) | — | — | ✅ |
| 2.2 wizardStore (back-nav preserves; hidden never in tree; supersede rule) | wizardStore.test.ts | Unit | ✅ | ✅ 7/7 + 6/6 supersede |
| 2.3 shell helpers (packages fetch, default package, conceptual nav, email early-capture) | wizard.test.ts | Unit | ✅ | ✅ 17/17 |
| 2.4 TypeScreen (5 cards, testids `type-card-*`, Bautizo alias `otro`) | wizard-screens.test.tsx | Unit | ✅ | ✅ 6/6 |
| 2.5 SectionScreen + AnswerField (RHF per section + manual safeParse; hidden fields absent) | wizard-screens.test.tsx | Unit | ✅ | ✅ 3/3 |
| 2.6 ReviewScreen (summary, package/template select, re-filter, final validation re-run) | wizard.test.ts | Unit | ✅ | ✅ 3 cases |
| 2.7 SuccessView (`draft-success`/`draft-slug`/`draft-link` parity) | wizard-screens.test.tsx | Unit | ✅ | ✅ |
| 2.8 page.tsx replaces ProjectForm with WizardShell | — (e2e) | E2E | — | ✅ |
| 2.9 drop legacy branch (answers-only union) | project.test.ts + events.test.ts | Unit | ✅ | ✅ 37/37 |
| 2.10 delete ProjectForm.tsx | — (e2e) | E2E | — | ✅ |
| 2.11 e2e wizard anchors (type cards → Tu evento → Información → Revisar → Crear proyecto → draft-success + slug 404; RequestForm still renders) | create-project-draft.spec.ts | E2E | ✅ | ✅ 22/22 |
| 2.12 Gates | — | — | — | ✅ all |

## WU-3 TDD Cycle Evidence (Slice 3 — Corrección admin) — complete, PR 3 merged `ad08019` — 6/6

| Task | Test File | Layer | RED | GREEN | REFACTOR |
|------|-----------|-------|-----|-------|----------|
| 3.1+3.2 page branch + panel | project-correction.test.tsx | Unit | ✅ Failed import | ✅ 5/5 | ✅ unused-import cleanup |
| 3.3 correctProjectEventAnswers | events.test.ts + correction.test.ts | Unit | ✅ 8 failed | ✅ 32/32 | ✅ tsc type coerce |
| 3.3 pure core (buildCorrectedEventState) | correction.test.ts | Unit | ✅ Failed import | ✅ 10/10 | ✅ real default fixture |
| review carry: coupleNames REQUIRED | wizard.test.ts + registry.test.ts | Unit | ✅ 3 failed | ✅ 67/67 | ➖ None |
| review carry: supersede trust boundary | filter.test.ts + events.test.ts | Unit | ✅ 6 failed | ✅ 31/31 | ➖ None |
| 3.4 integration sync | event-onboarding.test.ts | Integration | N/A (new) | ✅ 66/66 | ✅ alias config fix |
| 3.5 e2e correction | admin-correct-project-event.spec.ts | E2E | N/A (new) | ✅ 23/23 | ✅ helper opts |
| 3.6 Gates | — | — | — | ✅ all | — |

## PR-3 Fresh-Context Review Hardening (2 findings, APPLIED in commit `8c3cc01`)

Review verdict: APPROVED, 0 CRITICAL; 2 recommended hardening items applied now.

| Fix | Test File | Layer | RED | GREEN | REFACTOR |
|-----|-----------|-------|-----|-------|----------|
| H1 server-side required pass (correctProjectEventAnswers + createProjectDraft) | events.test.ts | Unit (action) | ✅ 5 failed | ✅ 61/61 (events) | ✅ generic msg public / composed path+msg admin; caps=[] documented |
| H1 guard: non-boda with celebrant still accepted | events.test.ts | Unit | ➖ guard (passes both) | ✅ | — |
| H2 preserve protagonists on supersede strip (celebrant→coupleNames conversion) | filter.test.ts + correction.test.ts | Unit | ✅ 2 failed | ✅ 92/92 (filter+correction) | ✅ Map replaces→superseding id, hasOwnProperty guard |

- **H1 (review WARNING real, registry.ts:148 / ProjectEventCorrection.tsx:106)**: `correctProjectEventAnswers` validated with permissive `EventFormAnswersSchema` and the correction form is `noValidate` — an admin could persist a boda with empty/absent `coupleNames` and protagonists silently fall to template default. Fix: both `correctProjectEventAnswers` AND `createProjectDraft` (which previously relied ONLY on client-side wizard validation) now re-run `validateWizardTree(eventType, [], canonicalAnswers)` AFTER the supersede canonicalization and BEFORE any write — the existing pure helper, no hand-rolled validation. Public action returns the generic "Revisa los campos del formulario."; the admin action returns a composed `path: message` string (e.g. "event.coupleNames: Campo obligatorio") that the panel already surfaces via `result.error`. Capabilities passed as NONE deliberately: no registry field is both capability-gated AND required today, so this enforces exactly the ungated required set (hidden fields never block, public R4) without a package-capabilities DB read. Permissive schema untouched for optional fields.
- **H2 (review WARNING theoretical, filter.ts:114-123)**: `dropSupersededAnswers` stripped `celebrant` from a boda tree even when `coupleNames` was ABSENT; strip-then-transform discarded the protagonist (template default). Fix: CONVERSION preferred over strict canonicalization — when the superseding delta key is absent, the superseded base value is converted into it (`celebrant` value → `coupleNames`), matching the transform precedence `coupleNames ?? celebrant`; when both present, the delta value wins and the base key is dropped (canonical). Implemented in `dropSupersededAnswers` (benefits createProjectDraft, correctProjectEventAnswers, buildCorrectedEventState automatically).
- **Interplay H1×H2**: canonicalization runs BEFORE the required pass, so a boda carrying only the superseded `celebrant` is converted to `coupleNames` and then passes the required check — protagonists preserved end-to-end (covered by action tests).
- **Test count**: +9 unit tests (8 RED-verified + 1 guard) → 656/656 (was 647).
- **Existing test adapted**: "maps DB errors to a typed result" now includes `date` so the required pass is satisfied and the mocked DB-update error is reached (the test's intent is DB error mapping, not validation).

## Test Summary (cumulative)

- **Unit 656/656** (was 647; +9 hardening) · **Integration 66/66** (WU-3 suite: RPC-seeded event → buildCorrectedEventState → ADMIN-client atomic update → read-back byte-consistent blobs + anon 42501 no-fuga) · **E2E exit 0** (23/23 incl. retries; admin correction + boda-required + wizard flows; create-project-draft + admin-correct-project-event green in every run) · **tsc 0 errors** · **lint 0 errors** (2 pre-existing warnings in untouched publish-atomicity.test.ts / rls-matrix.test.ts) · build via e2e webServer.
- **E2E infra flake note (discovery)**: full-suite first-attempt failures (admin-login `toHaveURL` timeout, `[WebServer] Error: The destination stream closed early`) are cold-start/parallel-load infra flakes — failure set differs run to run (run1: 5 failed/3 flaky → run2: 4 flaky → run3: 1 flaky, exit 0) and all pass on retry; none involve onboarding logic. onboarding e2e specs pass in isolation and every full run.

## Files Changed (PR-3 hardening commit `8c3cc01`)

- `src/lib/actions/events.ts` (mod) — `validateWizardTree` required pass in `createProjectDraft` + `correctProjectEventAnswers` (server-side enforcement, after canonicalization, before write)
- `src/lib/onboarding/filter.ts` (mod) — `dropSupersededAnswers` converts superseded base value → superseding delta key when the delta key is absent (H2); map replaces→superseding id
- `src/lib/actions/events.test.ts` (mod) — 7 new action tests (H1 rejections ×2 per action, celebrant-only acceptance ×2, non-boda guard ×1) + maps-DB-errors test adapted (adds date)
- `src/lib/onboarding/filter.test.ts` (mod) — H2 conversion test + describe doc update
- `src/lib/onboarding/correction.test.ts` (mod) — H2 conversion through buildCorrectedEventState (hermetic core)

## Commits (branch feat/event-onboarding)

1. `51ce69e` feat(onboarding): require boda protagonists (coupleNames) per user decision
2. `46fd9e3` feat(onboarding): canonicalize superseded answers at the trust boundary
3. `931c461` feat(onboarding): add admin correction action with deterministic re-derivation
4. `568efc8` feat(admin): branch event editor on project_id to ProjectEventCorrection
5. `1154f78` test(integration): cover admin correction atomicity and unidirectional sync
6. `5111519` test(e2e): cover the admin correction flow and the derived config sync
7. `58d941c` chore(event-onboarding): mark WU-3 tasks complete in tasks.md
8. `8c3cc01` fix(onboarding): enforce boda protagonists server-side and preserve superseded values (PR3 review) — HARDENING BATCH, not pushed

## Verification Gates (cumulative, all pass)

- `pnpm test` **656/656** · `pnpm test:integration` **66/66** · `pnpm test:e2e` **exit 0** (23/23 incl. retries; infra cold-start flakes only, all pass on retry) · `pnpm tsc --noEmit` **0 errors** · `pnpm lint` **0 errors** (2 pre-existing warnings) · build via e2e webServer

## Deviations from tasks.md / design

1. **Line budget deviation (MAJOR — reported to orchestrator)**: WU-3 slice = 1410 changed lines vs forecast ~230–280 (third consecutive major miss). Hardening batch = 216 insertions/16 deletions (5 files). PR 3 carried the same size:exception acknowledgement as PRs 1–2 (total change 64 files / +7567/−408 vs ~900–1100 forecast).
2. **coupleNames REQUIRED (user decision)**: registry `required: true` (WU-3) + NOW enforced server-side in BOTH actions (H1) — the required pass is no longer client-side-only for the public path nor missing for the admin path.
3. **Supersede at TRUST BOUNDARY**: `dropSupersededAnswers` in createProjectDraft + correctProjectEventAnswers + buildCorrectedEventState — now with protagonist-preserving CONVERSION when the delta key is absent (H2) instead of unconditional strip.
4. **H1 capability semantics**: server-side `validateWizardTree` is called with `capabilities: []` — enforced required set = ungated required fields only (identical to the wizard's enforcement today since no required field is capability-gated); avoids a package-capabilities DB read and keeps "hidden fields never block" (public R4).
5. **Correction action error surface**: single-message composed `path: message` (panel already renders `result.error`); structured `issues` array remains updateDraftConfig-only per the ActionResult contract.
6. **The correction action CANNOT run in integration tests** (server action needs Next request context/cookies) — integration proves the DB contract via the ADMIN client + `buildCorrectedEventState`.
7. **tests/integration/vitest.config.ts + "@" alias** (test infra, WU-3).
8. **Panel is presentational**: `noValidate` form kept (UX); the ACTION is the enforcement point; no per-field client validation added.

## Next (resolved at archive)

- **Verify phase**: done — PASS WITH WARNINGS (21/21 req, 43/43 scen, 6/6 invariants, all gates green on merged main `ad08019`).
- **Archive**: this record + verify-report + 6 delta specs synced + change folder moved to `openspec/changes/archive/2026-08-30-event-onboarding/`.
- **Follow-ups (out of scope)**: `draft_config` backfill/drop (ADR-0007); project-event publishing (publishEvent reads draft_config today); groups C/D (Slice 4); sprint1-sales-machine archive hygiene (uncommitted leftovers in the working tree).