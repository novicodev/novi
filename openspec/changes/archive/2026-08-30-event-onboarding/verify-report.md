# Verify Report — event-onboarding

**Mode**: openspec file + Engram (hybrid) · **Strict TDD**: ACTIVE (strict-tdd-verify.md loaded)
**Verdict**: ✅ **PASS WITH WARNINGS** (VERIFIED WITH WARNINGS)

**Change**: `event-onboarding` — canonical declarative guided event-info capture (groups A+B), decoupled from the visual editor.
**Slices**: WU-1 fundación (#52, merge `2334a24`) · WU-2 wizard público (#54, merge `69b23d6`) · WU-3 corrección admin (#56, merge `ad08019`).
**Verified against**: origin/main `ad08019` (current tip). Tree diff `origin/main ↔ feat/event-onboarding` is **empty** (branch is exactly 3 merge commits behind main); gates executed from the checked-out working tree whose tracked content is byte-identical to main. Working-tree uncommitted drift (sprint1-sales-machine archive leftovers: deleted change files, 2 modified main specs, untracked specs/ADR-0007) is **markdown-only** and outside the change — it does not affect any gate (verified below).

---

## 1. Completeness

| Artifact | Status |
|---|---|
| Proposal / Explore / Doc-review / Design / Tasks on main | ✅ all committed (`openspec/changes/event-onboarding/*`) |
| 6 delta specs on main | ✅ event-onboarding, public-event-onboarding, event-management, commercial-hierarchy, package-catalog, invitation-editor |
| ADR-0008 on main | ✅ `docs/adr/0008-canonical-event-info-capture.md` |
| Tasks `[x]` | ✅ **39/39** checked (contract said 40; WU-1 has **17** tasks, not 18 — see WARNING W2) |
| apply-progress | ⚠️ **Engram only** (#1089, topic `sdd/event-onboarding/apply-progress`); NOT committed on main/branch, NOT on disk (see WARNING W1) |
| Migrations 00017–19 | ✅ applied in order on the local stack (`supabase migration list`); integration suite re-applies each verbatim |
| Commits | ✅ 3 stacked PRs merged to main; no dangling branch commits (branch fully merged) |

## 2. Gate Evidence (run on merged-main content, 2026-08-29)

| Gate | Command | Result |
|---|---|---|
| Unit | `pnpm test` | ✅ **71 files, 656/656 passed** (2.90s) |
| Integration | `pnpm test:integration` (local stack 553xx) | ✅ **10 files, 66/66 passed** |
| E2E | `pnpm test:e2e` (prod build :3100) | ✅ **23/23 passed** (fresh `next build && next start`; `[WebServer] destination stream closed early` log line = documented infra flake, caused **no** failures this run — all 23 green on first attempt) |
| Type-check | `pnpm tsc --noEmit` | ✅ **0 errors** |
| Lint | `pnpm lint` | ✅ **0 errors** (2 pre-existing warnings in untouched `publish-atomicity.test.ts` / `rls-matrix.test.ts` — not this change) |
| Build | via e2e webServer | ✅ exit 0 |
| package.json / lockfile | `git diff` vs pre-change tip | ✅ **0 changes** (gate 4.1: no new deps, `@hookform/resolvers` absent) |

Matches the apply-progress claims exactly (656/656 · 66/66 · 23/23 · 0 · 0).

## 3. TDD Compliance (strict module — apply-progress #1089 vs reality)

| Check | Result | Details |
|---|---|---|
| TDD Evidence reported | ✅ | Engram #1089, cumulative: WU-1 17/17, WU-2 12/12, WU-3 6/6, PR-3 hardening 2/2 (RED→GREEN per change) |
| All tasks have tests | ✅ | 39/39 — every test file referenced exists on main and ran green in this verification |
| RED confirmed (test files exist) | ✅ | registry/filter/transforms/answersSchema/project/wizardStore/wizard/wizard-screens/project-correction/correction + events.test.ts + integration + 2 e2e specs — all present |
| GREEN confirmed (tests pass now) | ✅ | 656 unit + 66 integration + 23 e2e all pass on execution (this run) |
| Triangulation adequate | ✅ | Multi-case per behavior (e.g. H1 rejections ×2 actions, celebrant-only acceptance ×2, unknown-ID/features/gated/ungated filter cases; transforms hermetic ×2) |
| Safety Net for modified files | ✅ | WU-3 rows show `N/A (new)` for new files (integration/e2e suites are new); modified files (events.ts, filter.ts) show RED cycles with prior counts |
| Assertion quality | ✅ | See §6 — no tautologies, no ghost loops, 0 `vi.mock` across onboarding unit suite |

**TDD Compliance: 7/7 checks passed.**

## 4. Test Layer Distribution

| Layer | Tests | Files | Tools |
|---|---|---|---|
| Unit (hermetic, node-env) | 656 | 71 | vitest (no DOM for lib; `renderToStaticMarkup` for screens) |
| Integration (local stack 553xx) | 66 | 10 | vitest + supabase-js (service/anon/admin) + psql |
| E2E (:3100 prod build) | 23 | 12 specs | Playwright Chromium |
| **Total** | **745** | **93** | |

Onboarding-specific: unit `registry 7 · filter 18 · transforms 17 · answersSchema 13 · wizard 19 · correction 11 · wizardStore 7 · wizard-screens 6 · project-correction 5` (103 tests) + `project.test.ts` (validation) + `events.test.ts` (actions) + integration `event-onboarding.test.ts` (11 DB-level tests) + e2e `create-project-draft.spec.ts` + `admin-correct-project-event.spec.ts`.

## 5. Changed File Coverage

Coverage analysis **skipped** — no coverage tool configured (vitest runs without `--coverage`; no coverage provider in devDeps). Informational, not a failure.

## 6. Assertion Quality Audit (Step 5f — MANDATORY)

Scanned all onboarding test files (3,362 lines) for banned patterns:
- **Tautologies**: none. `expect(result.success).toBe(true)` instances are safeParse checks always paired with value-asserting companion tests (invalid guestCount/date/time/markup rejections, unknown-type rejection).
- **Ghost loops**: none — loops iterate fixed literal arrays (`["boda","cumpleanos","xv","bautizo","otro"]`), never query results.
- **Orphan empty checks**: none — every `toEqual([])` (validateSection/validateWizardTree) has a companion non-empty test asserting exact issue paths (`["event.coupleNames"]`, `["event.celebrant","event.date"]`).
- **Smoke-only tests**: none — screen tests assert the user-visible contract (testids, labels, `not.toContain` for superseded/hidden fields, `/Paso\s*\d/` absence, empty-state degrade).
- **Mock-heaviness**: 0 `vi.mock` in all onboarding unit files (pure functions tested directly).
- **Implementation-detail coupling**: none found (assertions target behavior/DB ground truth; e2e reads DB via service-role client to verify derived config).

**Assertion quality**: ✅ All assertions verify real behavior.

## 7. Requirement Coverage — 21/21 requirements, 43/43 scenarios (all with passing covering tests)

### event-onboarding (7 req / 13 scen)
| Req | Evidence |
|---|---|
| R1 Declarative Registry | `registry.ts` base+delta+`getEventFormDefinition` merge puro · S1 `registry.test.ts:45` · S2 `registry.test.ts:70,76` |
| R2 Capability-Filtered | `filter.ts` · S1 `filter.test.ts:31` · S2 `filter.test.ts:57` (same def across tiers) |
| R3 form_answers canonical | S1 integration `persists form_answers… atomically` · S2 integration anon 42501 (`:260`) + view no-projection (`:274`) |
| R4 Pure transforms | `transforms.ts` · S1 `transforms.test.ts:73,101` + integration `:346` · S2 hermetic `transforms.test.ts:93,157` + `correction.test.ts:162` |
| R5 Guided pipeline | S1 integration RPC v2 atomic + e2e wizard flow · S2 `events.test.ts` VALIDATION_ERROR paths + `project.test.ts` |
| R6 One canonical home | `transforms.test.ts:231` (one home per field) + integration `:612` (boda `celebrant` null — coupleNames B-canonical) + `events.test.ts:235` |
| R7 Unidirectional admin sync | S1 integration WU-3 byte-consistency + e2e admin-correct + `correction.test.ts:61` · S2 `CreateProjectDraftSchema` rejects client `invitationConfig` (`project.ts` refine + `project.test.ts`) + read-only panel (`project-correction.test.tsx:77`) |

### public-event-onboarding (6 req / 11 scen)
| Req | Evidence |
|---|---|
| R1 Type screen | S1 `wizard-screens.test.tsx:38` + e2e · S2 `wizard-screens.test.tsx:26` + e2e 5 cards visible |
| R2 Conceptual nav | `wizard-screens.test.tsx:132` (`/Paso\s*\d/` absent) + e2e headings |
| R3 Back-nav no loss | S1 `wizardStore.test.ts:48,61` (back then forward) · S2 `wizard.test.ts:182` + `answersSchema.test.ts:40` (hidden never blocks) |
| R4 Capability visibility | S1 `wizardStore.test.ts:91` + `filter.test.ts:218` + e2e `Anfitriones` count 0 |
| R5 State ≠ truth | S1 `wizard.test.ts:152–186` (final re-run) + ReviewScreen `handleCreate` + server-side H1 pass (`events.test.ts:284,293`) · S2 e2e submit → `draft-success` + slug 404 |
| R6 Replaces ProjectForm | S1 `ProjectForm.tsx` deleted (diff −187) · S2 `RequestForm.tsx` + `request-form.test.tsx` **0 diff** + e2e "Enviar solicitud" visible · S3 anchors pinned in-slice (spec rewritten to wizard) |

### event-management (+3 req / 6 scen)
| Req | Evidence |
|---|---|
| R1 form_answers column | S1 integration idempotency (re-apply ×2, default `'{}'`, NOT NULL) · S2 integration 42501 + view · S3 integration view narrow (no `form_answers`/`invitation_config` property, no SECRET leak) |
| R2 Drafts degrade | `correction.test.ts:140` + `project-correction.test.tsx:92` (empty state) + `answersSchema.test.ts:46` |
| R3 events.template | S1 integration `:374` (`editorial-calida-v1`) + `:564` · S2 legacy path unchanged: `src/lib/validation/event.ts` **0 diff**, `createEvent` tests green, editor e2e green |

### commercial-hierarchy (+2 req / 5 scen)
| Req | Evidence |
|---|---|
| R1 Capability matrix | S1 integration seed idempotent (`:119`) · S2 `filter.test.ts:31,48` + `wizard-screens.test.tsx:66,88` |
| R2 RPC v2 | S1 integration atomic persist (`:346`) · S2 integration prosecdef=f (`:140`) + anon denied (`:390`) + v1 sig gone (`:130`) · S3 integration rollback all-or-nothing (`:406`) |

### package-catalog (+1 req / 3 scen)
| Req | Evidence |
|---|---|
| R1 Capability contract | S1 `filter.test.ts:73` (unknown IDs ignored deterministically) · S2 `filter.test.ts:57` (deterministic per package) · S3 `filter.test.ts:73–74` ("features-style display string … zero effect") |

### invitation-editor (+2 req / 5 scen)
| Req | Evidence |
|---|---|
| R1 Admin correction | S1 integration WU-3 (50→120 re-derives, byte-consistent) + e2e admin-correct (250 + location) · S2 `correction.test.ts:25–56` (template resolution + join fallback) + integration `:374` · S3 integration single UPDATE + `project.test.ts` refine (config never client-side) · S4 `project-correction.test.tsx:92` |
| R2 Editor writes answers never config | `correction.ts` (transform-only writer) + panel read-only derived display + e2e ground-truth (`celebrant` null, config = transform output) |

**Requirement coverage: 21/21 requirements (100%) · 43/43 scenarios (100%) — zero UNTESTED/FAILING.**

## 8. Invariant Verification (ADR-0008) on main

| # | Invariant | Evidence | Result |
|---|---|---|---|
| 1 | `form_answers` canonical, never anon-readable | integration anon `select form_answers` → **42501**; `published_invitations` never projects it (no `SECRET_NAMES`); column-grant revoke/re-grant in migration 00017 (CHAR-002 pattern) | ✅ |
| 2 | `invitation_config` derived; transform sole writer | `CreateProjectDraftSchema` **rejects** client `invitationConfig` (refine + `project.test.ts`); server action runs `answersToInvitationConfig` + `InvitationConfigSchema` strict boundary; admin correction re-runs the SAME transforms | ✅ |
| 3 | Unidirectional sync `form_answers → transform → invitation_config` | integration WU-3: admin-corrected rows read back **byte-identical** to `buildCorrectedEventState` output; both blobs updated in ONE atomic UPDATE; e2e verifies DB ground truth | ✅ |
| 4 | Ownership A/B/C/D | A cols win for operational (`celebrant/date/time/location` from transform); B canonical for flexible (`guestCount` etc.); boda `coupleNames` B-canonical → structured `celebrant` stays **null** (integration `:612`, e2e `:84`, `events.test.ts:235`); C derived only; D never an answer destination | ✅ |
| 5 | Form ≠ editor | wizard writes answers only; visual editor untouched for legacy events; correction panel shows `invitation_config` **read-only** (`derivedConfigSummary`, no editor testid) | ✅ |
| 6 | Wizard state ≠ persisted truth | final validation re-runs before create (client `validateWizardTree` + `EventFormAnswersSchema` + **server-side** H1 required pass in BOTH `createProjectDraft` and `correctProjectEventAnswers`); boda `coupleNames` required enforced server-side (missing → generic error, never RPC/UPDATE) | ✅ |

**Invariants: 6/6 verified.**

## 9. Security

| Control | Evidence | Result |
|---|---|---|
| RPC v2 SECURITY INVOKER `prosecdef=f` | migration 00019 + integration SQL assertion | ✅ |
| Grants service-role-only (+authenticated ops); anon/public revoked | migration 00019 revoke/grant + integration anon rpc → 42501/PGRST202, nothing created | ✅ |
| `form_answers` never anon-readable (direct + view) | integration 42501 + view no-projection | ✅ |
| Honeypot / idempotencyKey / rate-limit fingerprint / `assertLocalNoviStack` | `createProjectDraft` code path (honeypot → ABUSE_REJECTED; rate-limit RPC; loopback guard) + `events.test.ts` | ✅ |
| Admin action gated | `getAuthorizedClient()` before fetch in `correctProjectEventAnswers` + `edit/page.tsx` (notFound before any query) | ✅ |
| RPC shape guard | non-object `p_form_answers` rejected (P0001, integration `:425`) | ✅ |

**Security: all controls verified.**

## 10. Backward-Compatibility

| Case | Evidence | Result |
|---|---|---|
| Legacy (non-project) events keep existing editor | `edit/page.tsx` branch on `project_id`; e2e `create-edit-publish` (2 tests) green | ✅ |
| v1 RPC callers | `p_form_answers` DEFAULT `'{}'`; integration v1-payload test | ✅ |
| Pre-onboarding drafts `form_answers='{}'` degrade | correction empty-state + integration + schema accepts empty tree | ✅ |
| Legacy template resolution (`events.template` + join fallback) | `resolveProjectEventTemplateKey` tests + integration `:374`; `events.template` fixed by RPC v2 | ✅ |
| Legacy `createEvent` / `TemplateIdSchema` path | `src/lib/validation/event.ts` 0 diff; `createEvent` tests + editor e2e green | ✅ |
| `RequestForm` (asesoría) frozen | `RequestForm.tsx`/`request-form.test.tsx` 0 diff; e2e asserts "Enviar solicitud" still renders | ✅ |

**Backward-compat: all verified.**

## 11. Process

| Check | Result |
|---|---|
| All tasks `[x]` with RED→GREEN evidence | ✅ 39/39; evidence table in Engram #1089 (WU-1 17/17, WU-2 12/12, WU-3 6/6, hardening 2/2); every referenced test file exists and passes on execution |
| Migrations 00017→18→19 applied in order | ✅ (`supabase migration list` shows 17/18/19 applied sequentially) |
| No uncommitted code drift affecting the change | ✅ drift is markdown-only (sprint1-sales-machine archive leftovers: deleted change docs, 2 modified main specs tagged "Actualizado vía sprint1-sales-machine", untracked specs/ADR-0007) — zero effect on src/tests/migrations/config; `git diff` between origin/main and working tree tracked code is empty |
| Line budget / size exceptions | ⚠️ documented MAJOR deviation in apply-progress: WU-3 = 1410 changed lines vs ~230–280 forecast (third consecutive miss), hardening +216; total change 64 files / +7567/−408 vs ~900–1100 forecast — acknowledged per-slice, no spec break |

## 12. Findings

### CRITICAL
- **None.**

### WARNING
- **W1 — apply-progress artifact not in the repo.** `openspec/changes/event-onboarding/apply-progress.md` exists **only in Engram** (#1089); it was never committed to the branch or main, and is not on disk. The TDD evidence was independently re-verified (test files exist, all pass), so impact is process-only — but the repo loses the RED→GREEN record for future audits. Fix during archive: commit the apply-progress with the change.
- **W2 — Task-count discrepancy vs contract.** Contract stated 40 tasks (18 WU-1); `tasks.md` on main has **39** (WU-1 = 17 tasks, 1.1–1.17) — apply-progress also reports WU-1 17/17. All 39 are `[x]`, zero unchecked. No functional impact; the contract's WU-1 count was off by one.
- **W3 — Line-budget deviation (design/tasks forecast).** WU-3 slice (1410 lines + 216 hardening) and the overall change (+7567/−408 across 64 files) far exceed the chained-PR forecasts (~900–1100 total; WU-3 ~230–280). Documented as a MAJOR deviation in apply-progress and acknowledged per PR (size:exception). No spec or design decision was broken — WARNING for process/forecast accuracy only.

### SUGGESTION
- **S1 — Main-spec delta sync is the pending archive step.** The 6 delta specs exist under `openspec/changes/event-onboarding/specs/` on main, but `openspec/specs/` has NOT yet received the event-onboarding sync (the untracked `openspec/specs/commercial-hierarchy/` + `package-catalog/` dirs in the working tree are sprint1-sales-machine's baseline sync — they contain no capability-matrix content). `sdd-archive` should apply the delta sync and commit `apply-progress.md` + this report together.
- **S2 — Clean up the sprint1-sales-machine archive leftovers.** The incomplete archive operation (deleted change docs, modified main specs, untracked specs/ADR-0007) should be committed or reverted so future verify runs start from a clean tree.

## 13. Final Verdict

✅ **PASS WITH WARNINGS** — all five gates green on merged main (`ad08019`): unit 656/656 · integration 66/66 · e2e 23/23 · tsc 0 · lint 0. Requirement coverage **21/21 (100%)** and **43/43 scenarios (100%)** with passing covering tests. ADR-0008 invariants **6/6** verified. Security and backward-compat verified. TDD compliance **7/7** with clean assertion quality. No CRITICAL findings; 3 WARNINGs are process/forecast artifacts (apply-progress not committed, task-count off-by-one in contract, line-budget deviation), none affecting shipped behavior.

**Next recommended phase**: `sdd-archive` (sync the 6 delta specs into `openspec/specs/`, commit process artifacts incl. apply-progress + this report, then archive the change).