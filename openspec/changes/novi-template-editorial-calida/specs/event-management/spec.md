# Delta for event-management

## MODIFIED Requirements

### Requirement: Event Row with Registry-Key Template
The system MUST persist `events` with `template` as TEXT registry key, NOT a FK. It MUST enforce `CHECK (template IN ('basic-event-v1','editorial-calida-v1'))` via migration. Server Action `createEvent` MUST validar `isValidTemplateId` antes de insertar.
(Previously: CHECK solo `('basic-event-v1')`)

#### Scenario: Create event with valid registry key
- GIVEN name "Valentina XV" y `template="editorial-calida-v1"`
- WHEN `createEvent` invoca registro
- THEN se inserta `status='draft'`, `draft_config=registry[template].defaultConfig`, `published_config=NULL`

#### Scenario: Reject unknown template key
- GIVEN `template="unknown-v99"`
- WHEN se intenta insertar
- THEN CHECK constraint falla y Server Action retorna error validación antes de DB

#### Scenario: Migration idempotent both keys
- GIVEN DB tras migration
- WHEN `SELECT * FROM events WHERE template IN (...)`
- THEN ambos valores permitidos; rows existentes `basic-event-v1` intactas
