# Documentation Review Report: novi-rsvp-lista-invitados

**Date**: 2026-08-25
**Reviewer**: sdd-doc-review (automated)
**Proposal**: v3 — MVP Flujo B (manual, sin formulario)

## 1. Executive Summary

The change introduces a new `guest-rsvp` capability (a `guests` table with per-guest url-safe tokens, one read-only SECURITY DEFINER RPC `get_guest_rsvp(p_token)` executable only by `anon`, a framework-agnostic TS core, and an admin guest-management surface) and modifies `public-invitation` (`/[slug]` RSC gains a `?invitacion=` searchParams carve-out for server-side identity resolution).

The docs tree review found one **critical drift in the proposal itself**: the declared feature doc target `features/event-management/README.md` **does not exist**. The project has a single feature domain, `features/invitations/`, whose README is `features/invitations/README.md`. Every spec/design/apply phase must target that file instead.

Two further decisions require surfacing: the change is a **cross-application boundary** (novi ⇄ a future Astro app sharing the same Supabase backend through a read-only anon RPC + token transport), which matches this project's ADR conventions — yet the proposal marks ADR **Not required**. And the root `README.md` is kept tightly in sync with the data model/routes/ADRs but is **absent** from the proposal's Documentation Impact section.

## 2. Affected Documentation (exact paths)

### Feature Documentation (REQUIRED — `[x]` in proposal)
- **File**: `features/invitations/README.md` — **Action: Update** (proposal names the wrong path `features/event-management/README.md`; the real feature dir is `features/invitations/`).
  - Add the new `guest-rsvp` capability to the "Capabilities" table: `guests` table, `get_guest_rsvp` read-only anon RPC, pure TS core (`src/lib/guest-rsvp/`, injected `SupabaseClient`).
  - Extend the `public-invitation` capability row to document the `?invitacion=` token transport (server-side identity resolution; `?guest=` reactive island preserved).
  - Document the admin guest-management surface: bulk mint (`nombre | tel/email`), list + per-status counts, copy personalized link `<site>/<slug>?invitacion=<token>`, manual status toggle `pending|confirmed|declined`.
  - Document the shared RPC contract novi ⇄ Astro and the explicit `REVOKE SELECT ON guests FROM anon` guard (auto-expose trap / CHAR-002 regression).

### Architecture Documentation (REQUIRED — `[x]` in proposal)
- **No `docs/architecture.md` exists in this project.** Architecture conventions are recorded as ADRs under `docs/adr/`. The proposal's Architecture Docs item ("documentar la costura de extracción — núcleo puro ⇄ RPC contrato ⇄ consumo Astro futuro — como convención") therefore maps to an **ADR**, not to a standalone architecture file.

### ADR (RECOMMENDED — proposal marks `[ ] Not required`)
- **Recommendation: create `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md`** (next sequential number after 0001–0004).
- **Title**: "Shared read-only anon RPC + identity-via-token transport (novi ⇄ Astro)".
- **Rationale**: this project already uses ADRs to record public-boundary and token-transport decisions (ADR-0003 "Scoped Token Injection"; ADR-0004 "Private-First Intake"). This change adds a **new public read-only anon surface** (`get_guest_rsvp`) that is the novi ⇄ Astro cross-app contract and an **identity-via-URL-token transport** — the same decision category the existing ADRs cover. It is a security-relevant boundary (token → identity for an unauthenticated caller) worth an ADR. The proposal's `[ ] Not required` should be amended to `[x]`, or the ADR authored in a later phase.
- **Suggested content (from proposal v3)**: one read-only SECURITY DEFINER `get_guest_rsvp(p_token)` (`set search_path = public`; `revoke execute from public, authenticated` + `grant execute to anon`; join filters `events.status='published'`); anon can never `SELECT guests` (explicit `REVOKE SELECT`); tokens are 24+ chars url-safe random, no sequential ids; the RPCs are the novi ⇄ Astro contract; no `submit_guest_rsvp`.

### Other Documentation (RECOMMENDED — proposal marks `[ ] None`)
- **File**: `README.md` — **Action: Recommended update (drift risk; NOT in the proposal's Documentation Impact)**.
  - The root README enumerates the data model, routing, core decisions, and `openspec/specs/*`. A new `guests` table, the admin guest routes, and the `?invitacion=` carve-out will drift it if untouched. Add: `guests` to the Data Model SQL block; admin guests routes to Routing; a Core Decisions bullet or ADR link; the explicit `REVOKE SELECT ... FROM anon` auto-expose note (README already documents `auto_expose_new_tables = true`); the `?invitacion=` transport in the public flow.

### Specs (CONSUMED BY sdd-spec, not edited in this phase)
- **File**: `openspec/specs/public-invitation/spec.md` — the spec phase must author the delta carve-out. Wording evidence below.
- **File**: `openspec/specs/event-management/spec.md` — referenced by the change (FK events, admin role, published gate). No edit here; may be touched by the spec phase for the `guests` FK.

## 3. Public-invitation spec wording evidence

Current spec requirement "Guest Param Island (80ch)", `openspec/specs/public-invitation/spec.md` line 27, verbatim:

> RSC (`page.tsx`) MUST NOT leer `searchParams` para evitar no-reactividad; puede pasarlo como prop opcional pero islas son fuente reactiva.

This **confirms** the proposal's v2/v3 claim (the requirement currently forbids the RSC from reading `searchParams`). The delta spec carve-out MUST:
- add `?invitacion=` as an explicit, narrow server-side-read exception (identity resolution only), and
- preserve `?guest=` as the reactive 80ch client island, and
- require identical elegant degradation (absent/invalid token ⇒ identical render to today, never an error).

## 4. Doc-drift risks

| Risk | Likelihood | Note |
|---|---|---|
| **Wrong feature path in proposal** | High | `features/event-management/README.md` does not exist. Real target: `features/invitations/README.md`. Must be corrected in the proposal and honored in spec/design/apply. |
| **ADR under-documentation** | Med | Proposal marks ADR `[ ] Not required`, but the read-only anon RPC + token transport is a public security boundary and cross-app contract matching ADR-0003/0004 conventions. Recommend ADR-0005. |
| **README drift** | Med | `guests` table, admin routes, `?invitacion=` carve-out, and the anon-revoke guard will silently desync the root README if not added (not in the proposal's doc impact). |
| **auto_expose_new_tables trap** | High if omitted | The explicit `REVOKE SELECT ON guests FROM anon` guard (CHAR-002 regression, pinneado select→42501) deserves permanent documentation (README + ADR), matching the project's existing `auto_expose_new_tables = true` note. |
| **No architecture.md file** | Low | The proposal's "Architecture Docs" `[x]` item has no target file; must be realized as ADR-0005 or it will be dropped. |

## 5. Verdict

- **Required updates (per proposal `[x]`)**: `features/invitations/README.md` (corrected path); architecture convention → ADR-0005.
- **Recommended (drift)**: `README.md`; amend proposal ADR checkbox to `[x]`.
- **Deferred to sdd-spec**: `openspec/specs/public-invitation/spec.md` carve-out; `openspec/specs/event-management/spec.md` FK/role/gate.
- **Not modified in this phase**: no `.ts`, `.tsx`, `.sql`; ADR-0005 not authored (proposal marks it not-required — pending amendment); README not edited (not in the proposal's Documentation Impact).

## 6. Summary

- Architecture docs changed: 0 files edited this phase (1 ADR recommended, pending proposal amendment)
- ADRs created: 0 (1 recommended: `0005-shared-readonly-anon-rpc-token-transport.md`)
- Feature docs changed: 0 edited this phase (1 identified: `features/invitations/README.md` — corrected path)
- Other docs changed: 0 edited this phase (1 identified: `README.md`)

**Next**: sdd-spec — author the `?invitacion=` carve-out in `public-invitation` spec, add `guest-rsvp` capability spec, and correct the feature-doc path drift.