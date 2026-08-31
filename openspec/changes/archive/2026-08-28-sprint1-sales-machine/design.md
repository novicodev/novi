# Design: Sprint 1 — Sales/Production Machine (package → form → project in `draft`)

> Artifact store: `openspec` (source of truth). This document is the technical design only — it does NOT create migrations or modify code. The apply phase materializes the SQL below into `supabase/migrations/`.
> All resolved decisions are taken verbatim from `proposal.md`. Do not re-litigate.

## 1. Architecture overview

**Server Action boundary.** The transactional `createProjectDraft` flow runs as a **Next.js Server Action** (`"use server"`), invoked from a client island (the package-select + RHF form). The action:

1. Runs private-first intake safeguards **reused from `submitServiceRequest`** (`src/lib/actions/service-requests.ts`): idempotency hash, rate-limit, honeypot.
2. Validates the RHF+zod payload (customer contacts + `InvitationConfig` blob built from the editor `definitions.ts`/`fieldValues.ts` `updateSection`/`updateRootValue` semantics).
3. Calls a **single Postgres RPC `create_project_draft(...)`** over the **service-role server client** (`createServiceRoleClient()` from `src/lib/supabase/server.ts`) wrapped in `assertLocalNoviStack()` (private-first guard, only on the local stack).
4. Returns `{ projectId, slug, secureDraftLink }` to the client.

**Client vs server.** The browser/anon client (`createClient()`) is used **only** for the public catalog read (`packages`, `templates`, `package_templates`) and the public `/[slug]` read via the `published_invitations` view. The **service-role client** (secret key, server-only, **bypasses RLS**) is used for all inserts. No Supabase Auth customer session exists in Sprint 1.

**Atomicity & privilege model (clarified — Decision #1).** All four inserts (`customer → order → project → event`) happen **inside one RPC transaction** — all-or-nothing; any failure rolls back and `project`/`order`/`event` all land as `draft`. The RPC `create_project_draft(...)` is declared **`SECURITY INVOKER`** (NOT `SECURITY DEFINER`): it does not escalate privileges and runs with the privileges of its caller. The only caller is the **service-role server client** (`createServiceRoleClient()`), which has `bypassrls`, so the inserts succeed without RLS interference. `execute` on the RPC is **revoked from `anon`/`public`** and granted only to `service_role` (+`authenticated` for ops), so it can never be reached from the browser or an anon key. Net effect: **minimum privilege** — the function itself holds no elevated grant; the privileged path is exclusively the server-side service-role client behind the Server Action, which is never exposed to the client.

**Private-first posture.** `customers`, `orders`, `projects`, `package_templates` are private: anon gets **no** table-level grant. `packages`/`templates` are catalog → anon may `SELECT` (needed by the selection UI). The public read path exposes **only** `events.published_config` (the gated snapshot) through a `security_invoker = true` view — never `invitation_config` (draft).

## 2. Sequence diagrams (Mermaid)

### (a) Package select → form submit → transactional create (all `draft`)

```mermaid
sequenceDiagram
    actor U as Customer (browser)
    participant F as Form island (RHF+zod)
    participant A as Server Action createProjectDraft
    participant S as service-role client
    participant DB as Postgres (RPC create_project_draft)

    U->>F: Select package + templates (from catalog)
    F->>F: Build InvitationConfig blob (editor semantics)
    F->>A: submit({customer, packageId, templateId, config, celebration})
    A->>A: idempotency/rate-limit/honeypot (from submitServiceRequest)
    A->>A: assertLocalNoviStack()
    A->>S: rpc create_project_draft(...)
    S->>DB: BEGIN; insert customer; insert order(draft); loop slug-suffix insert project(draft); insert event(draft); COMMIT
    DB-->>S: {project_id, slug}
    S-->>A: {projectId, slug}
    A-->>F: {projectId, slug, secureDraftLink}
    Note over DB: project/order/event all status='draft' (not public yet)
```

### (b) Slug collision handling (`salome-port` → `salome-port-2`)

```mermaid
sequenceDiagram
    participant RPC as create_project_draft (txn)
    participant P as projects (UNIQUE slug)

    RPC->>P: insert project slug='salome-port'
    P-->>RPC: 23505 unique_violation
    RPC->>RPC: v_attempt=2; v_slug='salome-port-2'
    RPC->>P: insert project slug='salome-port-2'
    P-->>RPC: OK (row inserted)
    Note over RPC,P: UNIQUE constraint is source of truth; never a prior SELECT.
```

### (c) Public read `/[slug]` → `projects.slug` → `events.published_config`

```mermaid
sequenceDiagram
    actor U as Visitor (browser)
    participant P as /[slug]/page.tsx (RSC)
    participant C as anon client
    participant V as published_invitations (view, security_invoker=true)
    participant DB as projects JOIN events JOIN templates

    U->>P: GET /salome-port
    P->>P: isBlockedSlug(slug)?
    P->>C: select slug,published_config,template_key from published_invitations where slug=?
    C->>V: query (as anon)
    V->>DB: rows where projects.status='published' (+ legacy events.status='published')
    DB-->>V: published_config + template_key (definition_ref)
    V-->>C: 1 row (or 0 → 404)
    C-->>P: {published_config, template_key}
    P->>P: migrateConfig + InvitationConfigSchema.safeParse
    P->>P: getRenderer(template_key)
    P-->>U: rendered invitation (RSC + islands)
```

## 3. Data model DDL (full, ready-to-apply)

> A single shared trigger function is reused (idiomatic, CHAR-002-clean):
> ```sql
> create or replace function public.set_updated_at()
> returns trigger language plpgsql as $$
> begin new.updated_at = now(); return new; end; $$;
> ```

### `customers`
```sql
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or email ~* '^.+@.+\..+$'),
  phone text check (phone is null or char_length(phone) between 3 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();
```

### `packages` (catalog)
```sql
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  features jsonb not null default '[]'::jsonb,
  price numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_packages_updated_at before update on public.packages
  for each row execute function public.set_updated_at();
```

### `templates` (catalog; `definition_ref` = registry `TemplateId`)
```sql
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  definition_ref text not null,   -- maps to src/templates/registry.ts TemplateId
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.templates.definition_ref is 'Registry key (TemplateId), e.g. editorial-calida-v1. Validated in Server Action against templateRegistry keys; NOT a FK.';
create trigger trg_templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();
```

### `package_templates` (M:N junction)
```sql
create table if not exists public.package_templates (
  package_id uuid not null references public.packages(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  primary key (package_id, template_id)
);
```

### `orders` (freezes the commercial snapshot — Decision #2)
```sql
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  package_id uuid not null references public.packages(id) on delete restrict,
  total numeric not null,                       -- snapshot of price at purchase time
  deposit_amount numeric,                       -- nullable until checkout (Sprint 3)
  currency text not null default 'COP',
  status text not null default 'draft'
    check (status in ('draft','deposit_paid','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();
```
> `packages.price` is the *current* list price; `orders.total` is the immutable amount the customer actually paid (commercial snapshot). Critical for checkout in Sprint 3 — a later price change must NOT alter an existing order.

### `projects` (UNIQUE slug = source of truth)
```sql
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  package_id uuid not null references public.packages(id) on delete restrict,
  template_id uuid not null references public.templates(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft','ready','in_progress','review','approved','published')),
  slug text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_projects_slug_unique on public.projects (slug);
create index if not exists idx_projects_customer_id on public.projects (customer_id);
create index if not exists idx_projects_order_id on public.projects (order_id);
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
```

### `events` ALTER (evolve — idempotent, keeps existing columns)
```sql
alter table public.events
  add column if not exists project_id uuid references public.projects(id) on delete cascade,
  add column if not exists type text,
  add column if not exists celebrant text,
  add column if not exists date date,
  add column if not exists time time,
  add column if not exists location text,
  add column if not exists invitation_config jsonb not null default '{}'::jsonb;
-- `type`, `template`, `draft_config`, `published_config` already exist → preserved.
-- Reconciliation: legacy admin editor keeps writing draft_config; the NEW flow writes
-- invitation_config. A later change backfills draft_config→invitation_config, then drops
-- draft_config. published_config remains the gated public snapshot for BOTH flows.
create index if not exists idx_events_project_id on public.events (project_id);
-- CHAR-002: expose project_id to anon ONLY (non-sensitive FK) so the secure view can join.
-- Do NOT add invitation_config to any anon grant.
grant select (project_id) on public.events to anon;
```

### 3b. Event — structured columns vs `invitation_config` (form contract — Decision #4)

The form collects two kinds of data; the split is intentional (no new column per template field):
- **Structured columns (queryable/filterable):** `event.type`, `event.celebrant`, `event.date`, `event.time`, `event.location`.
- **Declarative `invitation_config` (InvitationConfig blob):** everything template-specific — hero, parents, story, etc. Rendering is already driven from this blob by the component-definition layer, so we never add per-template columns.

Example `invitation_config`:
```json
{
  "hero": { "title": "Mis XV años", "subtitle": "Salomé" },
  "parents": { "enabled": true, "items": [ /* ... */ ] },
  "story": { "enabled": true, "text": "..." }
}
```
The RHF+zod form produces BOTH: the structured fields are written to the `event` columns, and the InvitationConfig blob (built with editor `updateSection`/`updateRootValue` semantics) is written to `event.invitation_config`. Publish (Sprint 2/3) copies `invitation_config → published_config`.

### `guests` / `service_requests`
Unchanged. `guests.event_id` FK → `events(id) ON DELETE CASCADE` stays intact. `service_requests` stays a lead (ADR-0004).

### Indexes (explicit)
```sql
create unique index if not exists idx_projects_slug_unique on public.projects (slug);
create index if not exists idx_events_project_id on public.events (project_id);
create index if not exists idx_orders_customer_id on public.orders (customer_id);
create index if not exists idx_projects_customer_id on public.projects (customer_id);
create index if not exists idx_projects_order_id on public.projects (order_id);
```

## 4. RLS policies (private-first, CHAR-002-safe)

**Private tables** (`customers`, `orders`, `projects`): no anon access; admin-only via `app_metadata.role='admin'`; service-role bypasses RLS for inserts.

```sql
-- Pattern applied to customers, orders, projects (and package_templates write):
alter table public.<T> enable row level security;
revoke all on public.<T> from anon, authenticated;
grant all on public.<T> to authenticated;   -- grants exist so the admin policy can function
create policy "<T> admin all" on public.<T>
  for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
```

**Catalog tables** (`packages`, `templates`, `package_templates`): anon may read (selection UI); admin may write.
```sql
alter table public.packages enable row level security;
revoke all on public.packages from anon, authenticated;
grant select on public.packages to anon, authenticated;
grant insert, update, delete on public.packages to authenticated;
create policy "packages public read" on public.packages
  for select to anon, authenticated using (true);
create policy "packages admin write" on public.packages
  for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
-- (same pair of policies for templates and package_templates;
--  package_templates additionally keeps anon select for availability lookup)
```

**Public read path — secure view (never exposes draft).**
```sql
-- anon may read ONLY published projects' columns needed by the view:
grant select (id, slug, status, template_id) on public.projects to anon;
create policy "projects anon published read" on public.projects
  for select to anon using (status = 'published');

create or replace view public.published_invitations
with (security_invoker = true) as
select
  p.slug            as slug,
  e.published_config as published_config,   -- gated snapshot ONLY
  t.definition_ref  as template_key,        -- → registry TemplateId
  p.id              as project_id,
  e.id              as event_id
from public.projects p
join public.events e on e.project_id = p.id
join public.templates t on t.id = p.template_id
where p.status = 'published'
union all
select
  ev.slug, ev.published_config, ev.template, null::uuid, ev.id
from public.events ev
where ev.status = 'published' and ev.project_id is null;  -- legacy invites

grant select on public.published_invitations to anon, authenticated;
```

**RPC execute grants (Decision #1 — minimum privilege).** The `create_project_draft` RPC is callable ONLY by the server — never from the browser or an anon key. In `20260828000009_rpc_create_project_draft.sql`: `revoke execute on function public.create_project_draft(...) from anon, public;` and `grant execute ... to service_role, authenticated;` (finalize the exact signature when the RPC body is written in the apply phase).

**Why this is CHAR-002-safe:** anon has **no** table-level grant on `customers/orders/projects/package_templates`; the only anon-readable surface is the `published_invitations` view, which projects exclusively `published_config` (never `invitation_config`/`draft_config`). The `projects` anon policy restricts rows to `status='published'`, so draft projects are invisible. The existing `events` anon column grant (migration 00006) is extended by **one** non-sensitive column (`project_id`) and deliberately does **not** include `invitation_config`.

## 5. Slug collision fix

**Decision: UNIQUE constraint is the single source of truth; no prior SELECT.**

- `projects.slug` carries an explicit `UNIQUE` index (`idx_projects_slug_unique`).
- **`lib/slug.ts` extension (design, not implemented):** add `generateUniqueProjectSlug(base, existsFn?)`:
  - `base = generateSlug(input)` (existing: lowercase, strip diacritics, non-alnum→`-`, fallback `'evento'`).
  - Loop `base`, `base-2`, `base-3`, … The optional `existsFn(slug)` is only a short-circuit optimization; it is **not** authoritative.
  - The authoritative guard is the DB UNIQUE: the RPC catches `unique_violation` (23505) and retries with the next `-N` suffix. Any race is resolved by the constraint, not by the pre-check.
- **RPC internal loop** (see §3 RPC below) implements the retry-inside-transaction. If a 23505 still bubbles to the Server Action (should not), the action re-calls with a fresh timestamp/random suffix.

This supersedes the current `createEvent` behavior (which only returned `SLUG_TAKEN` with no suffix).

## 6. Template → renderer mapping

> **Intentional denormalization (Decision #3):** `projects.package_id` and `projects.template_id` are kept even though `package` is reachable via `order → package`. They record the project's *production decisions* — a customer may buy `Premium` yet later switch `template_id` to `editorial`; the `order` stays `Premium` while the `project` carries `template_id = editorial`. Do not remove these columns.

- `templates.definition_ref` holds a `TemplateId` string (`'editorial-calida-v1'`, etc.).
- The Server Action **validates** `definition_ref` against `templateRegistry` keys (`src/templates/registry.ts`) before insert — no FK to the registry, app-side enum.
- On project creation, the chosen template's `defaultConfig` (`getTemplate(id).defaultConfig`) **bootstraps** the initial `InvitationConfig` blob; the customer form then mutates it via the same `updateSection`/`updateRootValue` semantics, and the result is stored as `events.invitation_config` (editable).
- `published_config` is the **gated snapshot**: publish (Sprint 2/3) copies `invitation_config → published_config` and sets `status='published'` on both `project` and `event`.
- Public render: `published_invitations.template_key` (= `definition_ref`) is forwarded to `getRenderer(template_key)` in `InvitationRenderer.tsx` — **no template-id literals**, generic adapter resolution. Unknown key → 404.

## 7. Sprint 1 vs deferred states

| Entity | Column | State | Implemented Sprint 1 | Deferred |
|---|---|---|---|---|
| `projects` | `status` | `draft` | ✅ created as `draft` | `ready`,`in_progress`,`review`,`approved`,`published` (Sprint 2/3) |
| `orders` | `status` | `draft` | ✅ created as `draft` | `deposit_paid` (Sprint 3), `cancelled` (later) |
| `events` | `status` | `draft` | ✅ created as `draft` | `published` transition + publish (Sprint 2/3) |
| `events` | `invitation_config` | editable blob | ✅ written by new flow | publish→`published_config` (Sprint 2/3) |
| `customers` | — | identity only | ✅ name/email/phone | auth/session (no Sprint 1) |
| `packages`/`templates` | catalog | selectable | ✅ read by anon | admin UI writes (admin role) |

## 8. Migration file plan (apply phase materializes these)

Repo convention = timestamped names (`YYYYMMDDHHMMSS_name.sql`). The notional `00007…0014` sequence maps as follows. Each file carries a **symmetric `DROP`/rollback** in a comment block (rollback mandatory).

| # | File | Contents | Rollback |
|---|---|---|---|
| 1 | `20260828000001_create_customers.sql` | `customers` table + trigger | drop trigger/table |
| 2 | `20260828000002_create_packages.sql` | `packages` catalog + trigger | drop table |
| 3 | `20260828000003_create_templates.sql` | `templates` + `definition_ref` + trigger | drop table |
| 4 | `20260828000004_create_package_templates.sql` | `package_templates` junction | drop table |
| 5 | `20260828000005_create_orders.sql` | `orders` + FKs + `order_status` CHECK + trigger | drop table |
| 6 | `20260828000006_create_projects.sql` | `projects` + FKs + `project_status` CHECK + **UNIQUE slug index** + trigger | drop index + drop table |
| 7 | `20260828000007_alter_events_add_project.sql` | ALTER `events` (project_id, celebration cols, `invitation_config` if absent, idempotent) + `idx_events_project_id` + grant `project_id` to anon (CHAR-002-safe) | drop added cols/index; revoke grant |
| 8 | `20260828000008_rls_commercial.sql` | RLS for `customers/orders/projects/package_templates` (private-first admin policies); catalog read grants + admin-write policies for `packages/templates/package_templates`; `projects` anon published-read policy + column grant; `published_invitations` view + anon grant | drop policies/view; revoke grants |
| 9 | `20260828000009_rpc_create_project_draft.sql` | `create_project_draft(...)` RPC (atomic inserts + slug-suffix loop, `SECURITY INVOKER`); revoke execute from anon/public, grant to `service_role`,`authenticated` | drop function; restore grants |

All migrations are **additive** (new tables, additive `events` columns with defaults, one new UNIQUE index on `projects.slug`). No existing `events`/`guests`/`service_requests` data is destroyed; `events.draft_config` is retained until backfill is verified in a later change. The slug routing change is isolated to `src/app/[slug]/page.tsx` (git-revertable).

> **Numbering reconciliation (archive note, 2026-08-28):** the notional 00001–00009 above is informational; the applied files use the real timestamped names — `20260828000002_create_packages.sql`, `0003_create_templates.sql`, `0004_create_package_templates.sql`, `0005_create_orders.sql` (packages/orders/projects ordered 00002/00012/00013 with customers at `00011_create_customers.sql`), `00007`/`00014` events ALTER, RLS split into `00008_catalog_rls.sql` + `00015_private_rls_view.sql`, `00016_rpc_create_project_draft.sql`, plus `00010_seed_catalog.sql`. The full file↔notional mapping is in `verify-report.md` §Migration file presence.

## 9. Testing plan (planned, not implemented)

Strict-TDD per `openspec/config.yaml` (`strict_tdd: true`). Reuse `assertLocalNoviStack` + local stack on port `553xx`.

| Layer | What to test | Approach |
|---|---|---|
| **Unit** (`pnpm test`, hermetic) | `lib/slug.ts` suffix generator: base + collision retry (`salome-port`, `salome-port-2`, `salome-port-3`); `generateUniqueProjectSlug` never trusts a pre-check. | Vitest; deterministic mock `existsFn`; assert suffix sequence. |
| **Integration** (`pnpm test:integration`, local stack) | **RLS matrix** for new tables: anon cannot SELECT/INSERT `customers/orders/projects/package_templates`; admin (`app_metadata.role='admin'`) full CRUD; anon CAN read `packages/templates/package_templates`; `published_invitations` exposes only `published_config`, never `invitation_config` (column-level no-leak); draft project returns 0 rows to anon. **Atomicity**: RPC rolls back all on failure; UNIQUE slug retry yields `-2`. | Vitest + supabase-js against `553xx`; mirror existing RLS-matrix + atomicity harness. |
| **E2E** (`pnpm test:e2e`, Playwright :3100) | Form → draft flow creates `customer+order+project(draft)+event(draft)`; `/[slug]` returns **404 while project is `draft`**; slug collision (`salome-port` then `salome-port-2`) yields distinct URLs; legacy `/[slug]` (events.slug) still resolves. | Mirror existing e2e specs (flow crítico, 404, colisión slug). |

**Given/When/Then example (slug collision):**
- *Given* a published project with slug `salome-port`
- *When* a new customer submits a project that generates base slug `salome-port`
- *Then* the RPC inserts `salome-port-2` and returns it (UNIQUE constraint enforced, no manual retry by caller).

**Given/When/Then example (private-first):**
- *Given* an anon client
- *When* it `select * from projects`
- *Then* it receives 0 rows (table-level grant revoked; only `published_invitations` exposes published rows).
