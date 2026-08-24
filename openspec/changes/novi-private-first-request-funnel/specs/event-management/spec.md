# Delta for event-management

## MODIFIED Requirements

### Requirement: Authenticated Admin Session Entry

The private admin surface MUST provide a `/login` password sign-in route using
the Supabase browser SSR client. A successful sign-in MUST redirect to
`/admin/events`; failures MUST display a generic message that does not reveal
provider, configuration, or account-enumeration details. The admin shell MUST
provide logout for manual validation. Session cookies MUST be refreshed through
the Next.js 16 root `proxy.ts` convention, which delegates to the shared
Supabase session updater. Authorization MUST continue to require
`app_metadata.role === 'admin'` and MUST NOT read `user_metadata`.

#### Scenario: Admin can start an authenticated session

- GIVEN valid credentials for a user whose `app_metadata.role` is `admin`
- WHEN the user submits `/login`
- THEN Supabase Auth stores the session cookies and the user is redirected to `/admin/events`

#### Scenario: Auth failures are generic

- GIVEN invalid credentials or a provider/configuration error
- WHEN the user submits `/login`
- THEN the route remains safe and shows only a generic sign-in error without secrets or provider details

#### Scenario: Non-admin remains denied

- GIVEN an authenticated user without `app_metadata.role === 'admin'`
- WHEN the user visits an admin route
- THEN the existing fail-closed authorization boundary denies access

#### Scenario: Session refresh uses proxy

- GIVEN an existing Supabase session nearing expiry
- WHEN the user requests an application route
- THEN root `proxy.ts` delegates to the Supabase updater so refreshed cookies reach the response

### Requirement: Manual Request Handoff

The event-management flow MUST keep commercial intake separate from event production. A `service_requests` record MAY reference one `events` row through a nullable association, but creating a request MUST NOT create an event automatically. Only an internal authenticated operation when the team starts production MAY write the association; it MUST remain traceable and MUST NOT copy the request into `draft_config`. Public invitation routes MUST continue to expose only published event data.
(Previously: la asociación era manual y nullable; ahora se explicitan la frontera de autenticación, la trazabilidad y la no conversión del brief en configuración.)

#### Scenario: Request does not create an event

- GIVEN una solicitud nueva con estado `new`
- WHEN se persiste desde el intake público
- THEN existe una solicitud aislada y no se crea ningún `events` draft automáticamente

#### Scenario: Handoff associates production work

- GIVEN una solicitud calificada
- WHEN el equipo inicia producción mediante el flujo interno autenticado
- THEN puede asociar el `event_id`, registrar notas y continúa el ciclo `draft → published`; la solicitud no se convierte en la configuración del evento

#### Scenario: Anonymous handoff is rejected

- GIVEN una petición pública que intenta crear/asociar un evento o escribir notas
- WHEN se procesa
- THEN se rechaza sin modificar `service_requests` ni `events`

#### Scenario: Draft edits do not leak after publish

- GIVEN evento `published` y luego se edita `draft_config`
- WHEN no se republica
- THEN `published_config` permanece intacto y `/[slug]` no cambia

#### Scenario: Request handoff does not write event configuration

- GIVEN una solicitud con brief y un `event_id` existente
- WHEN el admin asocia la solicitud durante el inicio de producción
- THEN solo se actualiza la asociación de `service_requests`; `draft_config` no recibe el brief y el evento conserva el ciclo `draft → publish`
