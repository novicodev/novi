# Proposal: Lista de Invitados RSVP — MVP Flujo B (manual, sin formulario)

> Revisión v3. Pivot tras v2: se DROPA el formulario de invitado por completo. Revisar `exploration.md` → "Re-exploración 2026-08-25 — Pivot a componente desacoplado".

## Intent

RSVP rastreable SIN formulario. Hoy el RSVP es solo WhatsApp y no guarda respuestas. MVP (Flujo B): el host registra MANUALMENTE el estado de cada invitado; un link personalizado `/<slug>?invitacion=<token>` identifica al invitado **server-side** para inyectar su nombre en `GuestGreeting` y en el mensaje WhatsApp prefillado. El canal de confirmación sigue siendo WhatsApp hacia el organizador (sin UI sí/no/tal vez, sin campo de nota). El núcleo TS puro queda reutilizable por un futuro proyecto Astro contra el MISMO backend Supabase.

## Scope

### In Scope
- **Migraciones ×2**:
  - `guests`: FK `event_id`→events cascade; `token` único 24+ url-safe; `name` (1..120); `email`/`phone` opcionales; `status` text + CHECK `pending|confirmed|declined` (sin dominio existente previo; `rsvpSchema` actual es solo WhatsApp); `created_at`/`updated_at`. RLS: `REVOKE ALL ON guests FROM anon, authenticated` + **`REVOKE SELECT ON guests FROM anon` EXPLÍCITO** (restricción `20260824000006`) + policy admin `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`.
  - **UNA** función SECURITY DEFINER read-only `get_guest_rsvp(p_token)` → `(guest_name, event_id, event_slug)`; `set search_path = public`; `revoke execute from public, authenticated` + `grant execute to anon`. **NO** `submit_guest_rsvp`.
- **Núcleo puro** `src/lib/guest-rsvp/` (cero imports de React/Next/`@/lib/supabase/*`; `SupabaseClient` INYECTADO): tipos, schemas Zod, generación/validación de token, parse masivo de textarea (`nombre | tel/email`, errores por fila), wrapper `getGuestByToken()`, `buildRsvpLink()`.
- **`src/app/[slug]/page.tsx`** (Modified): RSC lee `searchParams.invitacion` (await, estilo `params`), resuelve nombre server-side, inyecta identidad en los componentes existentes (greeting + WhatsApp prefill). Sin token / token inválido ⇒ render idéntico al actual (genérico, sin error).
- **Admin** `src/app/(admin)/events/[id]/guests/*`: textarea mint (`nombre | tel/email` por línea), lista con conteos por estado, copiar link personalizado por invitado, **toggle manual de status** (pending/confirmed/declined).
- TDD: unit del núcleo + integración RLS matrix + e2e `?invitacion=`.

### Out of Scope
- Form UI de invitado, nota, sí/no/tal vez, canal de confirmación nuevo (WhatsApp permanece intacto).
- `submit_guest_rsvp`, rate-limit, honeypot (diferidos del MVP; el RPC read-only los vuelve innecesarios).
- Packaging/publishing del núcleo para Astro (solo se documenta la costura; decisión lado Astro, no bloquea novi).
- Email/SMS, seating, ownership/multi-host, pagos.

## Capabilities

### New Capabilities
- `guest-rsvp`: modelo `guests` + RPC anónimo read-only `get_guest_rsvp` + núcleo TS agnóstico + gestión admin (mint masivo, lista+conteos, copy link, toggle status).

### Modified Capabilities
- `public-invitation`: el requisito vigente ("Guest Param Island", `spec.md:27`) exige literalmente "RSC (`page.tsx`) MUST NOT leer `searchParams`". El delta spec DEBE hacer carve-out explícito para `?invitacion=` (identity server-side) conservando `?guest=` como isla reactiva y exigiendo degradación elegante (sin/inválido ⇒ render idéntico, nunca error).

## Approach

Espejar patrones canónicos: anon-safety + revoke `20260823000001:38-48`, SECURITY DEFINER grant `20260824000004:16-64` (invertir destino → anon), policy admin `20260823000002:18-19`, restricción auto-exposición `20260824000006:2-11`. `get_guest_rsvp` hace join `guests`+`events` donde `e.status='published'` (filtro dentro del RPC). El RSC `/[slug]` resuelve el token server-side y pasa solo `name`/identidad a las islas — sin form, el shell `RsvpForm` de v2 NO se construye. Cliente Supabase inyectado desde el núcleo; los RPC son el contrato novi⇄Astro.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `supabase/migrations/*_create_guests.sql` | New | tabla + RLS + `REVOKE SELECT` anon explícito + index `event_id`/`token` |
| `supabase/migrations/*_guest_rsvp_get.sql` | New | `get_guest_rsvp` SECURITY DEFINER read-only + grant a anon |
| `src/lib/guest-rsvp/` | New | núcleo puro (tipos, Zod, token, parse, getGuestByToken, buildRsvpLink) + tests colocalizados |
| `src/app/[slug]/page.tsx` | Modified | carve-out `?invitacion=`; identidad server-side inyectada; degradación sin token |
| `src/invitations/shared/components/{GuestGreeting,WhatsAppRSVP}.tsx` | Modified | aceptan prop identidad (`name`) opcional; `?guest=` intacto |
| `src/app/(admin)/events/[id]/guests/` | New | mint masivo, lista+conteos, copy link, toggle status |
| `src/lib/actions/guests.ts` · `src/lib/validation/guests.ts` | New | patrón `ActionResult<T>` + schemas Zod (create/list/updateGuestStatus) |
| `tests/integration/rls-matrix.test.ts` | Modified | anon select→42501 + anon rpc happy/deny (published) + admin CRUD |
| `e2e/*.spec.ts` | Modified | token válido personaliza + token inválido degrada |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Auto-exposición anon de `guests` (`auto_expose_new_tables=true`) | High si se omite | `REVOKE SELECT ... FROM anon` explícito en migración + integración pinnea select→42501 (permanente) |
| Fuga de borrador vía join | Med | `get_guest_rsvp` filtra `events.status='published'` dentro del RPC; token de evento no-publicado/mismatched ⇒ inválido |
| Regresión de comportamiento `?guest=` / página pública | Med | token solo inyecta identidad; sin token ⇒ render idéntico; e2e degradación + e2e `?guest=` existente |
| Portabilidad rota (imports framework en núcleo) | Med | regla dura: cero React/Next/`@/lib/supabase/*`; verificable en verify |
| Enumeración de tokens | Low | 24+ chars url-safe aleatorios, sin IDs secuenciales |

## Rollback Plan

Down-migrations eliminan función, policy, RLS y tabla `guests`; revertir el carve-out en `page.tsx` y props de islas; borrar `src/lib/guest-rsvp/` y rutas admin guests. Sin cambios a `events`, templates ni WhatsApp (canal). El test 42501 queda como red permanente anti-regresión CHAR-002.

## Documentation Impact

### Architecture Docs
- [x] Update: documentar la costura de extracción (núcleo puro ⇄ RPC contrato ⇄ consumo Astro futuro) como convención.

### ADR
- [x] Create: `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` — contrato novi⇄Astro (RPC anon read-only `get_guest_rsvp` + transporte identidad-vía-token), rationale de seguridad, alternativas y consecuencias (doc-review: el ADR marcado "Not required" se recomienda y se autoriza aquí).

### Feature Documentation
- [x] Update: `features/invitations/README.md` — gestión de invitados, transporte `?invitacion=`, toggle manual de estado, contrato RPC compartido novi⇄Astro. (doc-review: corrige el path drift `features/event-management/README.md` → `features/invitations/README.md`; el dominio real es `features/invitations/`.)

### Other Documentation
- [x] Update: `README.md` — sincroniza Data Model (tabla `guests`), Routing (rutas admin guests), Core Decisions y lista de documentación con ADR-0005 (doc-review: drift risk).

## Dependencies

- Spec `event-management` (FK events, rol admin, gate published)
- Spec `public-invitation` (superficie modificada — ver Capabilities)
- Migraciones canónicas `20260823000001`, `20260823000002`, `20260824000004`, `20260824000006`
- Clients Supabase existentes (browser anon; admin/service_role para acciones)

## Success Criteria

- [ ] Gates actuales verdes: 211 unit + 22 integración + 6 e2e + lint + tsc
- [ ] Units nuevas del núcleo: token (entropía/unicidad), parse masivo con errores por fila, schemas Zod, `buildRsvpLink`
- [ ] RLS matrix: anon `select guests` → 42501 (pinneado); anon `get_guest_rsvp` resuelve token válido de evento `published`; token de no-publicado/mismatched ⇒ deny; admin CRUD + toggle status completo
- [ ] e2e: `/{slug}?invitacion=<válido>` personaliza greeting + WhatsApp prefill con nombre; token inválido ⇒ página idéntica sin error
- [ ] Copy-link admin produce `<site>/<slug>?invitacion=<token>`
- [ ] Toggle manual persiste `pending|confirmed|declined` y actualiza conteos

## Size Estimate

| Slice | Rango líneas |
|-------|--------------|
| Migraciones ×2 + RLS + integración | ~100–150 |
| Núcleo puro + units | ~250–350 |
| Admin guests (mint/lista/conteos/toggle) + tests | ~300–450 |
| `page.tsx` + props islas | ~50–100 |
| e2e (`?invitacion=` valid/invalid) | ~100–150 |
| **Total** | **~800–1.200** |

Sanity-check: sin `submit`/form el backend y núcleo se adelgazan vs v2 (1 función, sin honeypot/rate-limit), pero el admin crece por el toggle manual + conteos. Total **~800–1.200 líneas ≈ 2–3× el presupuesto de revisión (400)** → **chained PRs RECOMENDADO** (stacked-to-main). Slices naturales: (1) migraciones+RLS+matrix, (2) núcleo+units, (3) `page.tsx`+props islas+e2e público, (4) admin guests+toggle+e2e flujo completo.