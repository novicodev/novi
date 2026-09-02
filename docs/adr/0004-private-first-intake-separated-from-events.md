# ADR-0004: Private-First Intake Separated from Events

**Status**: Proposed

**Date**: 2026-08-23

**Context**

Novi is being positioned first as a made-to-order service. The public landing needs a traceable request funnel, while the existing `events` model represents production and publication. Putting prospect data into `events` would couple commercial intake to invitation configuration and could create unqualified drafts. The current admin/editor also has permissive access assumptions: authentication and effective restrictive RLS are not complete.

The immediate slice must keep the public boundary narrow. It must not expose the editor or internal data, and it must not imply that the editor is security-private. Real customer data and production operations require a separate P1 security issue covering authentication, authorization, and restrictive RLS.

**Decision**

We will use a separate `service_requests` record as the canonical public intake. It stores only the minimum contact, event, message, consent, status, timestamps, notes, and nullable `project_id` (FK to `projects`) plus `project_onboarding_access` token needed for manual handoff and private onboarding (`/start/:token`). `event_id` remains only for historical compatibility and MUST NOT be written for new conversions. The public action MAY insert a validated request, but public clients MUST NOT select requests, events, drafts, or admin data. WhatsApp is an optional follow-up channel, never the source of record.

Abuse protection uses a narrowly scoped Supabase PostgreSQL table and `SECURITY DEFINER` RPC. The public action sends an HMAC contact fingerprint plus configured window/max values; an atomic upsert returns allow/deny and service-role-only execution prevents public reads. One-day limiter-row pruning is operational evidence retention, not the retention policy for request contact data. Submission logs contain only `requestId`, stable code, latency, and accepted/rejected status.

The team will qualify a request before creating or associating an `events` row. The invitation lifecycle remains `draft → edit → save → publish → /{slug}`. Full editor/admin security is explicitly out of this decision and is a hard prerequisite before real customer data, production operations, or describing the editor as private.

**Consequences**

- Positive: commercial intake is traceable without contaminating invitation production data.
- Positive: the public surface has a clear marketing/request boundary and cannot reveal the editor by design.
- Negative: the first handoff is manual and requires an internal operational view or equivalent procedure.
- Negative: a narrowly scoped public insert still needs anti-spam controls and monitoring.
- Neutral: security hardening is a separate P1 dependency, not silently bundled into the funnel slice.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Store requests in `events` | Fewer tables; quick demo path | Mixes PII/brief with invitation config; creates orphan drafts; unclear status semantics | Violates the production/intake boundary |
| WhatsApp only | Minimal implementation | No canonical backlog, consent record, or reliable handoff identifier | Useful only as an optional complement or temporary experiment |
| Public editor/accounts first | Self-service product path | Expands auth, roles, multi-tenant, and privacy scope before validating demand | Outside the private-first service slice |

**Related**

- ADR-0001: Dual jsonb + RSC Wrapper + Zustand Single Store
- ADR-0003: Scoped Token Injection for Non-Template Surfaces
- Issue #10: integration/E2E testing (risk and follow-up)
- Issue #15: documentation hygiene
- PR #16: editorial public landing foundation
