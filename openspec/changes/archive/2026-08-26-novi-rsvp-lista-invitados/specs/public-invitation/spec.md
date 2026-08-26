# Delta for public-invitation

Base version: `openspec/specs/public-invitation/spec.md` (canonical HEAD pre-change).

## MODIFIED Requirements

### Requirement: Guest Param Island (80ch)
The system MUST soportar `?guest=` via islands Client con `useSearchParams`. Guest value MUST sanitizarse: trim, slice 80ch, nullable fallback. `GuestGreeting` y `WhatsAppRSVP` MUST ser `"use client"` que reescriben href `wa.me` en Client. System MUST usar `shared/utils/guest.ts` y `shared/utils/whatsapp.ts`.
**Carve-out explícito (excepción a la regla de no-leer searchParams en RSC):** el RSC (`page.tsx`) MAY leer `searchParams.invitacion` SOLO para resolver token→identidad server-side (via llamada admin/server-side al núcleo `guest-rsvp`, NUNCA el RPC anon desde el cliente) e inyectar el `name` del invitado como prop de identidad en `GuestGreeting`/`WhatsAppRSVP`. `?guest=` permanece como fuente reactiva de la isla (sin cambio). `?invitacion=` ausente o inválido ⇒ la página MUST renderizar idéntico al comportamiento actual (sin error, sin identidad parcial).
(Previously: "RSC (`page.tsx`) MUST NOT leer `searchParams` para evitar no-reactividad; puede pasarlo como prop opcional pero islas son fuente reactiva." — reemplazado por este carve-out acotado.)

#### Scenario: Guest greeting renders
- GIVEN URL `/{slug}?guest=Ana%20Mar%C3%ADa`
- WHEN página carga
- THEN Intro muestra "Para Ana María" vía island; sin `?guest` muestra fallback sin nombre

#### Scenario: Guest truncated 80ch
- GIVEN `?guest=` 120 chars
- WHEN `sanitizeGuest` ejecuta en island
- THEN `GuestGreeting` y href `wa.me` usan solo 80ch

#### Scenario: WhatsApp href rewrite no SSR leak
- GIVEN `rsvp.whatsappNumber` presente
- WHEN RSC renderiza initial href sin guest y island reescribe
- THEN no hydration mismatch; href final incluye guest encoded

#### Scenario: Valid invitation token injects identity server-side
- GIVEN URL `/{slug}?invitacion=<token válido>` de evento `published`
- WHEN RSC resuelve identidad server-side y renderiza
- THEN `GuestGreeting` y el mensaje WhatsApp prefillado muestran el `name` del invitado; `?guest=` sigue disponible como fuente reactiva

#### Scenario: Invalid or absent token degrades identically
- GIVEN URL `/{slug}?invitacion=<inválido>` o sin `?invitacion=`
- WHEN RSC no resuelve identidad
- THEN render idéntico al actual (genérico, sin error, sin identidad parcial); nunca `notFound()` ni leak de borrador