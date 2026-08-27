# Delta for event-management

## MODIFIED Requirements

### Requirement: Event Row with Registry-Key Template

The system MUST persistir `events` con `template` como TEXT registry key, NOT FK. MUST enforce `CHECK (template IN ('basic-event-v1','editorial-calida-v1','elegante-v1'))` via migration. Server Action `createEvent` MUST validar el template contra `TemplateIdSchema` (Zod, respaldado por el parity test registry↔enum) antes de insertar. La función `isValidTemplateId` permanece exportada pero sin cablear (dead code) y MUST NOT considerarse parte del flujo de validación.
(Previously: CHECK con los 2 ids.)

#### Scenario: Create event with valid registry key

- GIVEN name "Valentina XV" y `template="editorial-calida-v1"`
- WHEN `createEvent` valida con TemplateIdSchema e inserta
- THEN persiste `status='draft'`, `draft_config=registry[template].defaultConfig`, `published_config=NULL`

#### Scenario: Reject unknown template key

- GIVEN `template="unknown-v99"`
- WHEN `createEvent` valida
- THEN TemplateIdSchema rechaza y retorna error antes de DB (CHECK como segunda defensa)

#### Scenario: Migration idempotent all keys

- GIVEN DB tras migration
- WHEN `SELECT * FROM events WHERE template IN (...)`
- THEN los tres valores permitidos; rows existentes `basic-event-v1` intactas
(Previously: "Migration idempotent both keys" / "ambos valores permitidos".)