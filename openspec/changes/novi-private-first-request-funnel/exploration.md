# Exploration: novi-private-first-request-funnel

> Exploración de la primera vertical de Novi como servicio privado para vender y producir invitaciones digitales interactivas. Investigación basada en el repositorio actual, las especificaciones canónicas de OpenSpec y los issues #9–#15 más el PR fusionado #16. No se implementa código en esta fase.

## Decisión ejecutiva

La primera vertical no debe abrir un editor público ni crear cuentas SaaS: debe convertir la landing en una entrada comercial controlada y entregar cada solicitud al flujo interno de producción. La opción recomendada es un **formulario público mínimo como fuente estructurada**, con confirmación y CTA opcional a WhatsApp; el equipo interno continúa trabajando en `/admin/events` y publica manualmente la invitación.

El cambio es acotado si se separan claramente dos superficies: `request` (prospecto, intake, estado operativo) y `event` (producción/publicación). No conviene forzar solicitudes comerciales dentro de `events` ni adelantar la arquitectura de editor generalizable.

## Estado actual

### Producto y rutas

- `/` ya es una landing editorial estática, server-rendered y cacheable. Compone `Wordmark → HeroCollage → StorySteps → GalleryGrid → ClosingCta` y usa `<Reveal />` como único island cliente (`src/app/page.tsx`, `src/components/landing/**`).
- La landing comunica el producto, pero su CTA actual navega a `/admin/events`; **no captura una solicitud comercial**, datos del cliente, fecha, tipo de evento ni preferencia de contacto.
- `/admin/events` lista eventos y permite crear un draft. `/admin/events/[id]/edit` ofrece editor visual, preview, guardado, galería y publicación (`src/app/(admin)/admin/events/**`).
- `/{slug}` publica únicamente `published_config` para eventos `status='published'`, con renderer por registry, 404 para draft/inexistente y metadata derivada (`src/app/[slug]/page.tsx`).
- No existe ruta, tabla, Server Action, formulario o estado operativo de solicitudes. La única integración WhatsApp existente pertenece al RSVP de una invitación ya producida (`WhatsAppRSVP`), no al contacto comercial.

### Acceso y datos

- Supabase está conectado mediante `@supabase/ssr`, pero el middleware solo refresca sesiones; no hay login ni autorización efectiva.
- La migración de `events` mantiene RLS permisivo para anon y authenticated (`supabase/migrations/20260820000001_create_events.sql`). Esto hace que el admin actual sea funcional como herramienta privada por contexto, pero **no sea privado por seguridad**.
- `events` ya separa correctamente `draft_config` y `published_config`, valida con Zod y tiene publish atómico desde la perspectiva del contrato; sirve como backend de producción, no como CRM/intake.
- El stack aprobado ya cubre Next App Router, Server Actions, Zod, Supabase/PostgreSQL y Storage. No hay testing de integración ni E2E; solo Vitest unitario, lint, typecheck y build.

### Especificaciones canónicas relevantes

- `openspec/specs/public-landing/spec.md` define la landing como superficie de marca estática y su CTA actual hacia `/admin/events`; no define captación.
- `openspec/specs/event-management/spec.md` define el ciclo `draft → published`, registry de templates y aislamiento público; no define owner, autenticación, solicitudes ni estados comerciales.
- `openspec/specs/invitation-editor/spec.md` y `public-invitation/spec.md` cubren producción y publicación, incluyendo preview, Storage, RSVP y la ruta pública.
- `openspec/config.yaml` exige TDD estricto para lógica testeable, `pnpm test`, lint, typecheck y build; el presupuesto de revisión es 400 líneas y la estrategia es `ask-always` con `stacked-to-main`.

## Mapeo de issues y PR #16

| Referencia | Estado / intención actual | Lectura para private-first |
|---|---|---|
| #9 | Abierto, P2: exportar `COMPOSES` y cubrir completitud de adapters para futuros templates. | **Futuro / calidad de plataforma**. No bloquea intake. Mantener como deuda de extensibilidad del renderer interno. |
| #10 | Abierto, P1: testing de integración y E2E con Testing Library, jsdom y Playwright. | **Riesgo directo** del funnel: el submit público, Server Action y aislamiento admin no tienen cobertura automatizada. Priorizar al menos pruebas de contrato/acción; E2E completo puede ser slice posterior. |
| #11 | Abierto, P1: `ComponentDefinition`, editor schema-driven, `config_version`. | **No es prerequisito** para vender/producir con templates actuales. Reinterpretarlo como evolución del backoffice después de validar demanda; no introducirlo en el funnel. |
| #12 | Abierto, P2: mover secciones basic al folder del template y adoptar shared layer. | **Refactor interno no bloqueante**. Evitar mezclarlo con captura comercial para conservar rollback y foco. |
| #13 | Abierto, P2: layout/order/visibility, variantes y overrides por sección. | **No-go para esta vertical**: mejora personalización del editor, no adquisición. Puede seguir después de comprobar qué personalización se vende realmente. |
| #14 | Abierto, P3: operaciones AI estructuradas sobre config validada. | **Visión posterior**. El loop propuesta→revisión encaja con private-first, pero no hay que exponer agentes ni API antes de estabilizar intake y producción humana. |
| #15 | Abierto, P2: higiene documental por referencias stale en README y features. | **Conviene secuenciar antes o junto al cambio** si el nuevo roadmap modifica la narrativa; no es dependencia técnica del funnel. |
| #16 | Fusionado: landing editorial pública, CTA a admin, metadata, fonts, tokens scoped y contract tests. | Es la **base de adquisición** ya disponible. No debe revertirse ni convertirse en editor público; el siguiente cambio reemplaza/acompaña el CTA por la entrada comercial. |

## Capacidades, gaps y restricciones

| Área | Ya existe | Falta para la vertical |
|---|---|---|
| Descubrimiento | Landing editorial diferenciada y mobile/reduced-motion contract guardado. | Mensaje explícito de servicio, oferta, expectativas, proceso y CTA de solicitud. |
| Captura | Ninguna persistencia de prospectos. | Formulario mínimo, validación server-side, confirmación, anti-spam y estado de solicitud. |
| Contacto | Utilidad/CTA WhatsApp para RSVP de invitaciones. | Número comercial/configuración de contacto y mensaje prellenado; no mezclar RSVP con ventas. |
| Producción | Crear, editar, subir assets, guardar y publicar eventos desde admin. | Crear un evento de trabajo desde una solicitud (manual al inicio), notas/brief y estado operativo visible. |
| Privacidad | No existe cuenta pública; admin sin login y RLS permisivo. | Definir “privado”: sin editor/cuentas públicas en v1; asegurar que datos de leads no sean legibles públicamente y planificar auth/admin gate antes de manejar datos sensibles. |
| Observabilidad | Estados `draft/published`; errores de Server Actions. | Estados `new/contacted/qualified/in-production/delivered/rejected` o equivalente, timestamps y trazabilidad mínima. |
| Verificación | Vitest unitario, lint, tsc, build. | Pruebas de schema y action; E2E del camino landing→request→admin cuando #10 o un smoke mínimo esté disponible. |

## Alcance mínimo valioso recomendado (v1)

### Camino feliz

1. Visitante llega a `/` y entiende que Novi produce invitaciones interactivas por encargo.
2. Activa “Solicitar mi invitación” y completa solo lo necesario: nombre, WhatsApp/email, tipo de evento, fecha aproximada, mensaje breve y consentimiento de contacto.
3. El servidor valida el payload con Zod, normaliza datos y crea una fila `service_requests`/`inquiry` con estado inicial `new`; no crea un `event` automáticamente.
4. La interfaz confirma recepción y ofrece abrir WhatsApp con un mensaje prellenado que contiene un identificador no sensible de solicitud (o los datos mínimos que el negocio decida).
5. El equipo ve solicitudes nuevas en una vista interna mínima o en una salida operativa equivalente, contacta al cliente y crea manualmente el evento desde el flujo existente.
6. La producción sigue `draft → edit → save → publish → /[slug]`; la solicitud conserva el vínculo al evento solo cuando el equipo lo asocia.

### Datos mínimos sugeridos

`id`, `created_at`, `updated_at`, `status`, `contact_name`, `contact_channel`, `contact_value`, `event_type`, `event_date` nullable, `message` nullable, `consent_at`, `source`, `internal_notes` nullable y `event_id` nullable. El modelo debe evitar guardar más datos personales de los necesarios y no debe reutilizar `draft_config` para el brief comercial.

### WhatsApp como complemento, no como única fuente

WhatsApp-only es la opción más pequeña, pero pierde trazabilidad, depende de que el operador copie datos y no alimenta un backlog interno. Por eso se recomienda formulario mínimo como registro canónico y WhatsApp como acelerador de conversación. Si el negocio decide validar demanda con el menor código posible, WhatsApp-only puede ser un experimento explícitamente temporal, sin presentar la URL como workflow completo.

## No objetivos

- Editor público, autoservicio, onboarding o sistema de cuentas SaaS.
- Registro/login, roles completos, multi-tenant o exposición pública del admin como producto.
- Checkout, pagos, precios dinámicos, facturación o automatización de contratos.
- Automatización AI de edición/publicación; #14 queda como etapa posterior con revisión humana.
- Personalización libre de layout/variantes/configuración avanzada (#11/#13).
- Nuevo template, refactor de secciones o rediseño del renderer (#9/#12).
- CRM completo, email marketing, analytics avanzado, custom domains o gestión de clientes más allá del intake mínimo.

## Enfoques comparados

| Enfoque | Pros | Contras | Complejidad |
|---|---|---|---|
| **A. WhatsApp directo** | Implementación mínima; conversación humana inmediata; sin nueva tabla. | Sin backlog estructurado, difícil medir/retomar solicitudes, copia manual y dependencia del número/configuración. | Baja |
| **B. Formulario + `service_requests`** | Fuente estructurada, estados, trazabilidad, base para asociar producción; encaja con Supabase/Zod. | Requiere migración/RLS, UI interna y protección anti-spam; contacto posterior no es automático. | Media |
| **C. Formulario + WhatsApp + creación automática de event** | Camino demo corto desde lead hasta editor; menos trabajo manual. | Acopla datos comerciales a config de invitación, crea basura/drafts, requiere decisiones de mapping y seguridad antes de calificar al cliente. | Media-alta |

## Recomendación y secuencia

Recomendar **B con el CTA de WhatsApp de A como complemento**, manteniendo la producción manual. La frontera estable es: landing captura intención; solicitud representa oportunidad; evento representa trabajo contratado; invitación publicada representa entrega.

1. **Preflight/product decision**: confirmar campos mínimos, canal comercial, copy de oferta, estados y quién puede leer solicitudes. Resolver explícitamente si “privado” exige login antes de almacenar datos reales.
2. **Slice 1 — intake público seguro**: schema Zod compartido para request, migración `service_requests`, RLS de insert público/select interno según estrategia de acceso, Server Action, formulario, éxito/error y contract tests. Sustituir el CTA de landing sin alterar su lenguaje visual base.
3. **Slice 2 — bandeja interna y handoff**: lista de solicitudes nuevas, detalle/notas/estado y acción “crear evento” o procedimiento manual documentado. Asociar `event_id` solo al iniciar producción.
4. **Slice 3 — endurecimiento y evidencia**: auth/admin gate, anti-spam/rate limiting, E2E landing→request→handoff, revisión de privacidad, métricas básicas de conversión y documentación (#15).
5. **Después de validar ventas**: priorizar #10 para cobertura, luego #11/#12 según fricción real del equipo, #13 cuando clientes pidan control estructural y #14 cuando exista un contrato de operaciones estable. #9 puede acompañar cualquier evolución del registry.

## Riesgos

- **Privacidad real insuficiente (alto)**: el admin y RLS de `events` son permisivos. Un formulario puede almacenar PII sin que la aplicación sea realmente privada. Mitigación: minimizar datos, no exponer selects públicos, separar tabla/policies y convertir auth/admin gate en requisito antes de producción real.
- **Spam y abuso (alto)**: una Server Action o política de insert anónima puede recibir basura. Mitigación: honeypot/cooldown o rate limiting, límites de longitud, observabilidad y revisión manual; no prometer disponibilidad SLA en v1.
- **Acoplamiento request→event (medio)**: crear eventos automáticamente antes de calificar genera drafts huérfanos y confunde estados. Mitigación: vínculo nullable y handoff explícito.
- **Falsa sensación de funnel completo (medio)**: un CTA a WhatsApp no equivale a trazabilidad. Mitigación: formulario canónico o declarar WhatsApp-only como experimento temporal.
- **Presupuesto de review (medio)**: migración + action + UI pública + bandeja + tests puede superar 400 líneas. Mitigación: slices stacked-to-main, cada uno reversible; forecast explícito en tasks y decisión ask-always antes de apply.
- **Cobertura insuficiente (medio)**: no hay integración/E2E. Mitigación: TDD para schema/normalización/actions testeables y gates lint/tsc/build; tratar #10 como habilitador de confianza, no como dependencia para el primer prototipo.
- **Drift documental (bajo/medio)**: README y `features/invitations/README.md` contienen referencias stale (#15). Mitigación: actualizar solo la documentación afectada y no mezclar una limpieza amplia con cambios funcionales.

## Ready for Proposal

**Sí.** La propuesta debe fijar primero la definición operativa de “privado” y confirmar que el formulario mínimo es la fuente canónica, con WhatsApp como complemento. Debe declarar que no habrá cuentas/editor público, que el equipo seguirá produciendo desde el admin existente y que auth, anti-spam y E2E son endurecimiento posterior o condición para datos reales según la decisión del mantenedor. Por el presupuesto de 400 líneas, proposal/design/tasks deben conservar slices autónomos y rollback de migración/RLS.
