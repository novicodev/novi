# Delta for public-landing

## MODIFIED Requirements

### Requirement: Public Request Boundary

The landing MUST direct visitors to the public service-request intake rather than to `/admin/events`. The intake MUST expose only a validated, minimal public insert and a generic confirmation; it MUST NOT expose editor controls, draft/event data, internal request records, or an admin navigation path. WhatsApp MAY complement the canonical request submission but MUST NOT replace it, and the public endpoint MUST never grant editor access.
(Previously: la landing apuntaba al intake y prohibía editor/datos internos, pero no fijaba el contrato mínimo de insert, confirmación ni la prohibición explícita de acceso al editor.)

#### Scenario: CTA does not expose editor

- GIVEN un visitante en `/`
- WHEN activa el CTA principal
- THEN llega al intake público de solicitudes y no al editor, a `/admin/events`, ni a datos internos

#### Scenario: Public submission boundary

- GIVEN un visitante sin sesión con datos válidos
- WHEN envía el intake
- THEN solo puede crear una solicitud `new` validada, recibe confirmación genérica y no recibe sesión, rol ni acceso editor/admin

#### Scenario: Published-only public product boundary

- GIVEN un visitante sin sesión
- WHEN navega por la superficie pública
- THEN solo ve contenido de marketing y, tras una invitación publicada, la ruta pública `/{slug}`; nunca `draft_config`, solicitudes ni pantallas internas

#### Scenario: WhatsApp remains secondary

- GIVEN un submit confirmado
- WHEN el usuario elige WhatsApp
- THEN el enlace contiene solo una referencia opaca y la solicitud persistida sigue siendo el registro canónico
