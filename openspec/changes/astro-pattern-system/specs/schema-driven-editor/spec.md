# Delta for schema-driven-editor

## MODIFIED Requirements

### Requirement: Definition-Driven Tabs and Controls

`EditorClientWrapper` MUST derive tabs and field controls from the template's ComponentDefinitions (registry-sourced). Hand-written per-field JSX MUST be removed except the bespoke gallery panel (Storage upload + reorder + limit-12 — not expressible as a simple field; `imageList` documented as future extension). Semántica `musicUrl` por template: MUST generarse control en templates cuyo `renderOrder` incluye una sección consumidora (`MusicPlayer` — editorial-calida-v1 con `music`); MUST NOT generarse en templates sin ella (basic, elegante — las definiciones per-template ya gatean). El control `select` MUST renderizarse como dropdown de string-enum (`options`) cuando un field lo declara; en Opción A se entrega machinery-only sin instancias — un tipo de control sin campos NO renderiza nada y NO viola dead-surface (el guard checa key paths de fields, no tipos sin uso).
(Previously: "No `musicUrl` control MUST be generated in v1 (dead surface until a renderer section consumes it)" — invertido: la sección consumidora ya existe.)

#### Scenario: Generated editor exposes the hidden surface

- GIVEN an editorial-calida-v1 event
- WHEN the editor opens
- THEN tabs/controls derive from definitions; story, guestLabel, photoShare.url/pending, musicUrl y los 8 tokens editoriales son editables, y preview updates without request

#### Scenario: MusicUrl control present in consuming template

- GIVEN evento editorial-calida-v1 (`renderOrder` incluye la sección `music` consumidora de `musicUrl`)
- WHEN el editor deriva los controles de definitions
- THEN existe un control `musicUrl` editable

#### Scenario: No musicUrl control in non-consuming template

- GIVEN evento basic-event-v1 o elegante-v1 (`renderOrder` sin sección consumidora)
- WHEN enumera los controles derivados de definitions
- THEN no existe control `musicUrl` (exención per-template declarada)

#### Scenario: select renders as dropdown when declared

- GIVEN un field con `control:"select"` y `options` (cobertura unitaria de machinery)
- WHEN el editor renderiza
- THEN dropdown con las opciones del string-enum; en Opción A sin instancias de campo, nada extra se renderiza

#### Scenario: Additive controls keep e2e anchors intact

- GIVEN el contrato de anchors e2e (`Fecha`, `Título`, tab `Hero`, `Guardar`, `Publicar`, placeholder `"Georgia, serif"`)
- WHEN se añaden controles aditivos (`select` machinery, `musicUrl` en templates consumidores)
- THEN los strings pineados permanecen exactos; las 4 specs e2e pasan sin edición de anchors