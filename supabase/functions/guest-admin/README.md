# guest-admin — Supabase Edge Function

Organizer API for the **external Astro site** (static, no SSR). It mints,
lists and confirms guests against the shared `guests` table — keyed by `slug`
(the invitation-page context), so Astro operates its own guest list **without
creating novi events**.

The public anon surface is untouched: anon still only has the read-only
`get_guest_rsvp` RPC. This function uses the **service role** (bypasses RLS)
because it is a secret-authed organizer tool, never a public endpoint.

## Environment variables

| Variable | Source | Notes |
|---|---|---|
| `ADMIN_SECRET` | set via `supabase secrets set ADMIN_SECRET=...` | Required. The caller must send it in the `x-admin-secret` header. |
| `SUPABASE_URL` | auto-injected by Supabase at runtime | — |
| `SUPABASE_SERVICE_ROLE_KEY` | auto-injected by Supabase at runtime | Bypasses RLS — do NOT expose in public clients. |

Local dev:

```bash
supabase functions serve guest-admin --env-file .env.local \
  --port 55441
```

## Deploy

```bash
supabase functions deploy guest-admin --no-verify-jwt
```

`--no-verify-jwt` is required: auth is the `x-admin-secret` header, not a
Supabase JWT. CORS allows `content-type` and `x-admin-secret` headers for the
Astro organizer page origin.

## Endpoints

Single function; the action lives in the JSON body. All requests are `POST`
with header `x-admin-secret: <ADMIN_SECRET>`.

### list — all guests for a slug

```bash
curl -X POST https://<project-ref>.supabase.co/functions/v1/guest-admin \
  -H "x-admin-secret: $ADMIN_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"action":"list","slug":"mi-evento"}'
```

Response: `{ "ok": true, "guests": [ { "id", "name", "cupos", "treatment", "status", "token", "created_at" } ] }`
ordered by `created_at` ascending.

### mint — bulk create guests from textarea lines

One guest per line: `nombre <sep> campo <sep> tratamiento` — up to TWO optional
segments after the name. `campo` is an **email**, a **phone**, or **cupos**
(bare integer 1–999); `tratamiento` is the salutation `a|d|fam|grupo`
(case-insensitive, stored lowercase — NULL lets the frontend infer).
Name-only lines default to `cupos=1` with no treatment. Invalid lines are
reported per-row without aborting the batch.

Separator priority (first separator of the first matching type wins):
`;` (preferred — same key as comma on es keyboards) · `|` (compat) · tab
(spreadsheet pastes) · `,` ONLY when the text after it is a pure integer
(`Pérez, 3` → cupos 3; `Rodríguez, María` → the comma stays in the name;
`Ana, 0` → "Cupos inválido" error, since `, N` means cupos intent). The same
priority applies to the second separator (campo | tratamiento).

```bash
curl -X POST ... -d '{
  "action": "mint",
  "slug": "mi-evento",
  "lines": "Ana María\nJuan; 3; d\nMaría; ana@x.com; a\nLuis | +54 11 5555"
}'
```

Response:
```json
{
  "ok": true,
  "created": [ { "id": "...", "name": "Ana María", "cupos": 1, "treatment": null, "status": "pending", "token": "...", "created_at": "..." } ],
  "errors": [ { "line": 5, "message": "Tratamiento inválido: debe ser a, d, fam o grupo" } ]
}
```
Each created guest carries its `token` — the organizer builds the personalized
link `<site>/<slug>?invitacion=<token>`, and `treatment` drives the Astro
salutation ("Querida/Querido/Querida familia/Queridos").

### set_status — confirm/decline a guest

```bash
curl -X POST ... -d '{
  "action": "set_status",
  "id": "<guest-id>",
  "status": "confirmed"
}'
```

`status` ∈ `pending | confirmed | declined`. Response:
`{ "ok": true, "guest": { "id", "name", "cupos", "status", "token", "created_at" } }`.
Unknown id → `404` `{ "ok": false, "error": "Guest not found" }`.

## Error envelope

Non-2xx responses are `{ "ok": false, "error": "<message>", "code": "<CODE>" }`:

| Status | Code | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | missing/wrong `x-admin-secret` |
| 400 | `BAD_REQUEST` | malformed JSON, missing/invalid params, unknown action |
| 400 | `VALIDATION_ERROR` | mint with zero valid lines (errors included) |
| 404 | `NOT_FOUND` | `set_status` id does not exist |
| 500 | `DB_ERROR` / `CONFIG_ERROR` | database failure / missing env |

## Security notes

- Service role bypasses RLS **by design** (secret-authed organizer tool). Keep
  `ADMIN_SECRET` high-entropy and rotate it like a password; never ship it in
  the Astro static bundle — the organizer page must proxy the header from an
  env-var-backed source at build/runtime, never hardcode it in client JS.
- `get_guest_rsvp` (anon) remains the ONLY public read path; `guests` table
  SELECT stays revoked from anon (CHAR-002 pin, 42501 integration test).

## Tests

The pure parsing/token logic is copied self-contained into `parse.ts` /
`token.ts` (Deno-free) and unit-tested under the novi repo via vitest:
`tests/guest-admin-parse.test.ts` (`pnpm test`). The Deno entry is verified
with `supabase functions serve` + curl, and the Astro-side e2e later.