# Verification Report — novi-rsvp-lista-invitados

**Change**: novi-rsvp-lista-invitados (Slices A–D, chained PRs #30–#33, branch `feat/guest-rsvp-admin` @ `7ceb35a`)
**Version**: spec v1 (guest-rsvp) + public-invitation delta
**Mode**: Strict TDD (active)

## Completeness

| Metric | Value |
|--------|-------|
| Tasks total | 15 (A1–A3, B1–B6, C1–C3, D1–D4) |
| Tasks complete | 15 |
| Tasks incomplete | 0 |

All tasks marked `[x]` in `tasks.md`; every task's test artifact exists on disk and passes (verified below).

## Build & Tests Execution

**Build (prod, via e2e webServer `pnpm build && pnpm start` on :3100)**: ✅ Passed (e2e harness booted successfully)

**Tests — `pnpm test` (unit, hermetic)**: ✅ 292 passed / 0 failed / 0 skipped
```text
 Test Files  48 passed (48)
      Tests  292 passed (292)
   Duration  2.19s
```

**Tests — `pnpm test:integration` (real local Supabase stack, loopback 127.0.0.1:55321, guard passed)**: ✅ 31 passed / 0 failed
```text
 Test Files  5 passed (5)
      Tests  31 passed (31)
   Duration  905ms
```
Local-stack guard respected: ran only against the loopback stack (`.env.test.local` → 127.0.0.1:55321, `assertLocalNoviStack` passed). No hosted URLs touched. Migrations 20260825000001/00002 verified applied on the live stack (`\d public.guests` shows table + CHECKs + FK ON DELETE CASCADE + RLS policy; `get_guest_rsvp` present).

**Tests — `pnpm test:e2e` (Playwright, prod build :3100)**: ✅ 15 passed / 0 failed
```text
  15 passed (17.4s)
```
Includes the 6 new `public-invitation-token` tests and 3 new `admin-guests` tests, plus pre-existing suites (smoke, characterization, slug-collision, create-edit-publish, published-isolation) — no regressions. (One benign `[WebServer] destination stream closed early` teardown log; 0 test failures.)

**Lint — `pnpm lint`**: ✅ 0 errors / ⚠️ 2 warnings
```text
tests/integration/publish-atomicity.test.ts  18:7  warning 'service' assigned but never used   (pre-existing file, not this change)
tests/integration/rls-matrix.test.ts        259:20 warning 'updErr' assigned but never used    (changed file, Slice A)
```

**Type check — `pnpm exec tsc --noEmit`**: ✅ exit 0, no type errors

**Coverage**: ➖ Not available — no coverage provider configured (`vitest` without `@vitest/coverage-*`); report skipped, not a failure.

## Spec Compliance Matrix (guest-rsvp — 6 requirements, 16 scenarios)

| Requirement | Scenario | Test | Result |
|-------------|----------|------|--------|
| REQ-1 Guests Data Model | Mint guest row | `tests/integration/rls-matrix.test.ts > admin performs full CRUD on guests and toggles status` (insert → status `pending` asserted); `src/lib/actions/guests.test.ts > mints only valid lines…` | ✅ COMPLIANT |
| REQ-1 Guests Data Model | Cascade delete | (none found — no test deletes an event with guests; FK `ON DELETE CASCADE` verified statically in live schema via psql) | ❌ UNTESTED |
| REQ-1 Guests Data Model | Reject short token | Core: `src/lib/guest-rsvp/token.test.ts` (validateToken/isTokenShape reject <24); RPC guard: `rls-matrix.test.ts > anonymous get_guest_rsvp returns empty for malformed tokens`; DB CHECK `{24,64}` verified statically in live schema — no direct insert-rejection test of the table CHECK | ⚠️ PARTIAL |
| REQ-2 RLS Table-Level Security | Anon select guests pinned 42501 | `rls-matrix.test.ts > anonymous select(*) on guests is denied with 42501 (CHAR-002 pin)` | ✅ COMPLIANT |
| REQ-2 RLS Table-Level Security | Admin full CRUD | `rls-matrix.test.ts > admin performs full CRUD on guests and toggles status` (insert/read/update/delete + toggle) | ✅ COMPLIANT |
| REQ-3 Read-Only anon RPC get_guest_rsvp | Valid token of published event | `rls-matrix.test.ts > anonymous get_guest_rsvp returns identity for a valid token…` (asserts guest_name/event_id/event_slug) | ✅ COMPLIANT |
| REQ-3 Read-Only anon RPC | Token of unpublished event invalid | `rls-matrix.test.ts > …empty for a token of an unpublished (draft) event` + `…empty while the event is unpublished (status flip gate)` | ✅ COMPLIANT |
| REQ-3 Read-Only anon RPC | Unknown token invalid | `rls-matrix.test.ts > …empty for an unknown token` | ✅ COMPLIANT |
| REQ-4 Pure Framework-Agnostic Core | Bulk parse per-line errors | `src/lib/guest-rsvp/bulk-parse.test.ts` (10 cases incl. spec scenario `:60-63`, no partial throw) | ✅ COMPLIANT |
| REQ-4 Pure Framework-Agnostic Core | Token entropy uniqueness | `src/lib/guest-rsvp/token.test.ts` (24-char, base64url alphabet, 1000 unique, rejects <24/65/`=`/`+`/`/`) | ✅ COMPLIANT |
| REQ-4 Pure Framework-Agnostic Core | Build RSVP link | `src/lib/guest-rsvp/build-rsvp-link.test.ts` (exact `<site>/<slug>?invitacion=<token>`, trailing slash, pre-existing query) | ✅ COMPLIANT |
| REQ-5 Admin Guest Management Surface | Bulk mint from textarea | `e2e/admin-guests.spec.ts > admin mints guests… with a per-line error and sees counts` | ✅ COMPLIANT |
| REQ-5 Admin Guest Management Surface | Copy personalized link | `e2e/admin-guests.spec.ts > copy link produces <site>/<slug>?invitacion=<token>` (stubbed clipboard, exact string) | ✅ COMPLIANT |
| REQ-5 Admin Guest Management Surface | Manual status toggle persists | `e2e/admin-guests.spec.ts > status toggle persists and updates the counts` (UI + service-client DB read-back `confirmed`) | ✅ COMPLIANT |
| REQ-6 Documentation | Feature README updated | `features/invitations/README.md` — guests table, RPC, núcleo puro, `?invitacion=` transport, `REVOKE SELECT` guard CHAR-002 (grep-verified) | ✅ COMPLIANT |
| REQ-6 Documentation | ADR-0005 authored | `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` (contrato novi⇄Astro, security boundary) | ✅ COMPLIANT |

**Compliance summary**: 14/16 ✅ COMPLIANT · 1/16 ⚠️ PARTIAL · 1/16 ❌ UNTESTED

## Spec Compliance Matrix (public-invitation delta — 5 scenarios)

| Requirement | Scenario | Test | Result |
|-------------|----------|------|--------|
| Guest Param Island (80ch) | Guest greeting renders | `e2e/public-invitation-token.spec.ts > ?guest= remains a working reactive source` + `absent token leaves the page unchanged` (greeting rendered with name; absent → no greeting, no name) | ✅ COMPLIANT |
| Guest Param Island (80ch) | Guest truncated 80ch | `src/invitations/shared/utils/guest.test.ts` — "slices to 80ch", "keeps exactly 80ch when trimmed input is 90", "applies the 80ch slice to the server identity too" | ✅ COMPLIANT |
| Guest Param Island (80ch) | WhatsApp href rewrite no SSR leak | `e2e/public-invitation-token.spec.ts` — href reasserted to include `encodeURIComponent(name)` on `wa.me` link; page 200 with zero hydration failure across 6 e2e runs | ✅ COMPLIANT |
| Guest Param Island (80ch) | Valid invitation token injects identity server-side | `e2e/public-invitation-token.spec.ts > valid token injects the resolved identity…` + `server identity wins over a conflicting ?guest=` | ✅ COMPLIANT |
| Guest Param Island (80ch) | Invalid or absent token degrades identically | `e2e/public-invitation-token.spec.ts > invalid token renders identically…` + `absent token leaves the page unchanged` + `valid token of ANOTHER event does not personalize` (no 404, no leak, no partial identity) | ✅ COMPLIANT |

**Compliance summary**: 5/5 ✅ COMPLIANT

**Overall**: 19/21 scenarios ✅ COMPLIANT · 1 ⚠️ PARTIAL · 1 ❌ UNTESTED

## Correctness (Static Evidence)

| Requirement | Status | Notes |
|------------|--------|-------|
| Guests Data Model (migration 00001) | ✅ Implemented | uuid PK `gen_random_uuid()`, FK `events(id) ON DELETE CASCADE`, token UNIQUE CHECK `^[A-Za-z0-9_-]{24,64}$`, name 1..120, email/phone 3..160 nullable, status CHECK pending\|confirmed\|declined default pending, `updated_at` trigger, `idx_guests_event_id` (live schema verified). Token upper bound tightened from design sketch `{24,}$` to `{24,64}` — consistent across DB, RPC guard and core (`TOKEN_MAX_LENGTH=64`); spec only mandates ≥24, so compliant. |
| RLS (anon revoke + admin) | ✅ Implemented | `revoke all … from anon, authenticated`; explicit `revoke select on guests from anon` (CHAR-002 guard); admin policy `(auth.jwt()->'app_metadata'->>'role')='admin'` for all (USING + WITH CHECK); `grant select/insert/update/delete to authenticated` needed for policy effect, with loud WARNING comment against permissive policies. Anon table SELECT pinned 42501 by test. |
| Read-only anon RPC get_guest_rsvp | ✅ Implemented | SECURITY DEFINER + `set search_path = public`, join guests+events `e.status='published'`, returns `(guest_name, event_id, event_slug)`; malformed-token cheap guard; `revoke execute from public, authenticated` + `grant execute to anon`. No `submit_guest_rsvp` anywhere (grep). Authenticated execute revoked (integration-pinned 42501). |
| Pure framework-agnostic core | ✅ Implemented | `src/lib/guest-rsvp/` (types, token, schemas, bulk-parse, get-guest-by-token, build-rsvp-link) — zero React/Next/`@/lib/supabase/*` imports (grep); `SupabaseClient` injected (design D3); `resolveIdentityName` slug-binding anti-leak guard. |
| Admin Guest Management Surface | ✅ Implemented | `(admin)/events/[id]/guests/` page + 3 islands + `src/lib/actions/guests.ts` + `src/lib/validation/guests.ts`; server actions via `getAuthorizedClient()` (admin policy, never anon RPC — design D6); `resolveSiteUrl()` reads `NEXT_PUBLIC_SITE_URL` (fallback localhost:3000, documented in `.env.example:20`). |
| Documentation | ✅ Implemented | `features/invitations/README.md`, `docs/adr/0005…`, root `README.md` synced (modelo/rutas/ADR lines 33, 54, 68, 80, 89–90). |
| `/[slug]` carve-out | ✅ Implemented | `page.tsx` awaits `searchParams.invitacion` (Promise pattern), resolves via injected cookie anon client → `getGuestByToken` → `resolveIdentityName(slug)`; gated by `getTemplate(templateId)?.supportsGuestIdentity` (editorial-calida-v1: true, basic-event-v1: false — no wasted RPC); token failure never 500s/`notFound()`; identity → Renderer → compose → Intro/RSVP sections → `GuestGreeting`/`WhatsAppRSVP` `identityName` prop; `?guest=` preserved as reactive fallback (`resolveGuestDisplay`). |

## Coherence (Design)

| Decision | Followed? | Notes |
|----------|-----------|-------|
| D1 Read-only anon RPC + server-side identity resolution | ✅ Yes | RSC resolves via cookie anon client; never from client bundle; RPC is the novi⇄Astro contract. |
| D2 Token-via-`searchParams` on `/[slug]` carve-out | ✅ Yes | No dedicated `/rsvp/[token]` route; degrade-identical on invalid/absent. |
| D3 Injected `SupabaseClient` in pure core | ✅ Yes | Zero framework imports; `client.rpc` mocked in unit tests. |
| D4 Status enum pending\|confirmed\|declined | ✅ Yes | TEXT + CHECK, matches events/service_requests convention. |
| D5 Two separate migrations | ✅ Yes | 00001 table+RLS, 00002 function+grant; rollback comments in both. |
| D6 Status toggle = admin server action, never anon RPC | ✅ Yes | `getAuthorizedClient()` + admin RLS policy; e2e proves persistence via service read-back. |

## TDD Compliance

| Check | Result | Details |
|-------|--------|---------|
| TDD Evidence reported | ❌ | **apply-progress.md missing** — no "TDD Cycle Evidence" table. Module default: CRITICAL. Orchestrator pre-authorized fallback (tasks.md marks + git history); fallback applied below. |
| All tasks have tests | ✅ | 15/15 tasks map to an existing test artifact (unit/integration/e2e/doc-review), all files present on disk. |
| RED confirmed (tests exist) | ✅ | 15/15 test files verified present (unit: types/token/schemas/bulk-parse/get-guest-by-token/build-rsvp-link + actions/guests + validation/guests; integration: rls-matrix; e2e: public-invitation-token, admin-guests; docs: README+ADR). |
| GREEN confirmed (tests pass) | ✅ | 292 unit + 31 integration + 15 e2e all pass on execution; tsc clean. |
| Triangulation adequate | ✅ | 12–14 test cases per behavior cluster; multiple distinct expected values (reject/accept boundaries, exact strings, counts). No single-case behaviors with multi-scenario specs. |
| Safety Net for modified files | ⚠️ | Not recorded (no apply-progress). Git history shows separate test/infra commits and `pnpm test` covers 48 files (pre-existing suites green — no regressions). |

**TDD Compliance**: 5/6 checks passed (evidence artifact missing → orchestrator-sanctioned fallback used).

## Test Layer Distribution

| Layer | Tests | Files | Tools |
|-------|-------|-------|-------|
| Unit | 83 (57 core + 10 actions + 6 validation + 10 utils) | 11 | vitest |
| Integration | 31 (8 new guests-matrix) | 5 | vitest + real local Supabase stack (loopback 55321) |
| E2E | 15 (9 new: 6 token + 3 admin-guests) | 7 | Playwright, prod build :3100 |
| **Total** | **~129 change-relevant** (292 unit / 31 int / 15 e2e run) | **23** | |

## Changed File Coverage

Coverage analysis skipped — no coverage tool detected (no `@vitest/coverage-*` provider in devDependencies; `pnpm test` runs without `--coverage`). Not a failure per module rules.

## Assertion Quality

✅ All assertions verify real behavior — audited all 10 change test files: no tautologies, no ghost loops (token charset loops run on fixed 24-char output), no orphan empty-checks (each has non-empty companions), no smoke-only renders, mock assertions (e.g. `getGuestByToken` RPC arg, action insert rows) are value-asserted against real production calls with correct mock/assertion ratio. `types.test.ts` uses `@ts-expect-error` for the closed-union compile check — intentional, not a runtime tautology.

## Quality Metrics

**Linter**: ✅ 0 errors / ⚠️ 2 warnings (1 in changed file `rls-matrix.test.ts:259` — unused `updErr`; 1 pre-existing in `publish-atomicity.test.ts`).
**Type Checker**: ✅ No errors (`tsc --noEmit` exit 0).

## Issues Found

**CRITICAL**:
1. **Spec scenario "Cascade delete" is UNTESTED** — no covering runtime test deletes an event with seeded guests and asserts the guests rows are removed. Implementation is present and statically verified in the live schema (FK `ON DELETE CASCADE` via psql), so risk is low, but the scenario has no passing covering test (strict gate). A one-test integration addition (seed guest → delete event → assert guest gone) would close it.

**WARNING**:
1. **apply-progress.md missing** — Strict TDD requires a "TDD Cycle Evidence" table; none was persisted (module default: CRITICAL). Orchestrator pre-authorized fallback (tasks.md marks + git history) — all 15 test artifacts exist and pass, so the protocol's substance is verified, but the evidence artifact itself is absent.
2. **Spec scenario "Reject short token" is PARTIAL** — the table CHECK rejection path (`char_length(token)>=24` / `{24,64}` regex) has no direct insert-rejection test; the bound is covered at the core layer (unit) and the RPC guard (integration), and the CHECK is statically verified in the live schema.

**SUGGESTION**:
1. Lint warning in changed file `tests/integration/rls-matrix.test.ts:259` — unused `updErr` (and pre-existing `publish-atomicity.test.ts:18`).
2. Token bound tightened to `{24,64}` vs design sketch `{24,}$` — internally consistent (DB/RPC/core) and spec-compliant (spec requires ≥24 only); note for reviewer awareness, not a defect.
3. `[WebServer] destination stream closed early` log during e2e teardown — benign (15/15 passed); could be suppressed with a quieter webServer config.
4. Feature README references `NEXT_PUBLIC_SITE_URL` as canonical site-URL source (design open question 9) — confirmed documented in `.env.example:20`; consider a follow-up if the production origin must be request-derived.

## Verdict

**PASS WITH WARNINGS** — all 5 test suites green (292 unit / 31 integration / 15 e2e / lint 0 errors / tsc clean), 19/21 spec scenarios compliant and 14/15 tasks' test artifacts verified; blocked only on the untested cascade-delete scenario (statically verified FK) and the missing apply-progress TDD evidence artifact. Orchestrator decision: accept the static FK verification or add the cascade integration test before archiving.