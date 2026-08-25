# Design: fix-char002-draft-leak — Cierre de fuga de `draft_config` a anónimos

## Technical Approach

Dos capas independientes: **(b) column-level security** como fix principal — `revoke select (draft_config) on public.events from anon` — cierra AMBAS vías (SELECT directo PostgREST y payload RSC del editor) a nivel DB, con el patrón ya probado en `service_requests`; **(a) gate de página** con `getAuthorizedClient()` antes del fetch como defensa en profundidad contra drift futuro de grants. Se invierten conscientemente los 2 characterization pins (CHAR-002) y se añade regresión column-level a `rls-matrix`. TDD estricto: integración RED → migración aplicada → GREEN → inversión E2E. Referencia: delta spec `event-management` (requisito no-fuga, 3 capas).

## Architecture Decisions

### D1 · Migración — revoke por columna, solo `anon`

| Opción | Tradeoff | Decisión |
|---|---|---|
| **`revoke select (draft_config) on public.events from anon`** | Cierra ambas vías en DB; patrón probado (`service_requests` 00001/00005); `service_role` bypasea grants (ground truth intacto) | **Elegida** |
| Revocar también de `authenticated` | Rompe el editor admin (corre bajo ese rol, necesita la columna) | Rechazada |
| Solo gate en página (sin migración) | No cierra el SELECT directo por PostgREST con anon key | Rechazada |

`supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` (siguiente libre; última `00005`):

```sql
-- CHAR-002 fix: anon pierde lectura de draft_config a nivel columna.
-- RLS es ROW-level únicamente; auto_expose_new_tables=true otorga a anon
-- SELECT de TODAS las columnas por defecto. Este revoke es la frontera
-- column-level. NO re-grantear: vigente hasta la migración de grants
-- explícita (pre-2026-10-30) — esa migración MUST NOT re-exponer
-- draft_config a anon (el gate de página es defensa, no sustituto).
revoke select (draft_config) on public.events from anon;
```

Rollback simétrico, 1 línea: `grant select (draft_config) on public.events to anon;`. Nada más en la migración — solo privileges, ortogonal a RLS (no toca policies).

### D2 · Gate pre-fetch en `edit/page.tsx`

| Opción | Tradeoff | Decisión |
|---|---|---|
| **`getAuthorizedClient()` antes del fetch; `null` → `notFound()`** | Alinea la página con las Server Actions; cierra la carrera de streaming por construcción | **Elegida** |
| Confiar en `requireAdmin()` del layout | No frena el fetch de la página (carrera layout-async/page-async: el payload se emite antes del rechazo) | Rechazada |
| `redirect()` a /login | Revela existencia de la ruta + bucles; inconsistente con los `notFound()` L23/L33 | Rechazada |

Ubicación: `src/app/(admin)/admin/events/[id]/edit/page.tsx` — reemplaza el `createClient()` directo (L21) por el gate; el fetch de datos (L26) queda detrás. El fetch de `draft_config` jamás se ejecuta sin autorización → el body del 404 no contiene el config:

```ts
const supabase = await getAuthorizedClient();
if (!supabase) notFound(); // consistente con L23/L33
```

```mermaid
sequenceDiagram
    participant A as Anónimo
    participant P as edit/page.tsx (RSC)
    participant G as getAuthorizedClient()
    participant S as Supabase Auth
    A->>P: GET /admin/events/:id/edit
    P->>G: getAuthorizedClient()
    G->>S: auth.getUser()
    S-->>G: sin sesión / sin rol admin
    G-->>P: null
    P-->>A: notFound() — SIN fetch de draft_config
    Note over P,S: El fetch de datos nunca se ejecuta → el payload RSC del 404 no contiene draft_config (cierra la carrera de streaming)
```

### D3 · Inversión de los 2 characterization CHAR-002

- **`e2e/characterization.spec.ts`** (ruta real confirmada por doc-review — NO `char-002-draft-leak.spec.ts`): describe → `"CHAR-002 fixed regression"`; asserts: status 404; `editor-shell` count 0 (se mantiene); `draftMarker` **AUSENTE** en `page.content()` (inversión del pin L64–66, con el mismo `toPass` de 10 s para esperar el stream). Header reescrito (hallazgo resuelto).
- **`tests/integration/characterization.test.ts`**: inversión DB — anon `select("draft_config")` → `error` no nulo (42501); `select("id, status, published_config")` sigue sin error; admin `select("draft_config")` OK. Se elimina el assert `row?.draft_config).toEqual(config)`. Docblock `@characterization` reescrito (CHAR-002 resuelto, ya no pinneado; CHAR-001 intacto).
- Los asserts que reemplazan a los pins son de **no-fuga**: error 42501 / marcador ausente, no "comportamiento presente".

### D4 · Regresión nueva en `rls-matrix` + gate unit

Casos exactos a añadir en `tests/integration/rls-matrix.test.ts` (dentro del describe `events public can read published only`):

1. anon `select("draft_config")` → `error` no nulo (42501).
2. anon `select("*")` → columna `draft_config` omitida (outcome observable de PostgREST — no garantía declarada).
3. `authenticated`-sin-rol `select("draft_config")` → **0 filas, NO 42501** (protección row-level; fija el supuesto del delta spec §3.2b).
4. admin `select("draft_config")` → OK (guarda contra revocar del rol equivocado).
5. `service_role` `select("draft_config")` → OK (ground truth).

**Unit tests para el gate: NO** — `getAuthorizedClient()` ya existe y está cubierto por E2E + integración; la página queda delgada (gate inline ~3 líneas). Exploración §G lo confirma.

### D5 · Orden de apply seguro

Convención existente (test-safety-net D5): la suite de integración **NO bootea docker ni aplica migraciones** — asume `supabase start` + migraciones aplicadas (guard de identidad en `setup.ts` valida el stack). TDD estricto:

1. Escribir test de integración invertido → **RED** (sin la migración, anon aún lee).
2. Aplicar la migración al stack local (`supabase db reset` aplica todas; `db push` solo esta).
3. **GREEN**: suite pasa contra el stack migrado.
4. Inversión E2E (requiere build + migración aplicada).

El runner nunca aplica la migración por sí mismo.

### D6 · Delta spec / README (fold doc-review)

- **README L146**: **eliminar** la fila CHAR-002 de la tabla de pins (no marcarla "corregido" — contradice el contrato L141 "known-but-unfixed") + nota breve bajo la tabla: "CHAR-002 resuelto en fix-char002-draft-leak (2026-08-24); aserciones invertidas en integration y e2e".
- **README L123**: parenthetical → "CHAR-001 + regresión column-level (anon 42501/omitido, admin OK)".
- **Delta spec** (ya escrito por sdd-spec): declara las 3 capas + supuesto `authenticated`-sin-rol + outcomes PostgREST como escenarios observables, no MUST.
- **config.yaml**: solo al archivar (`next_action` quitar CHAR-002; `testing.layers` conteos) — fuera de este change.

### D7 · Drift futuro

Dos registros: comentario en la migración (D1: "NO re-grantear; la migración de grants pre-2026-10-30 MUST NOT re-exponer draft_config a anon") + requisito MUST NOT del delta spec. El gate de página (D2) es la segunda línea de defensa si una migración futura re-expone la columna.

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` | Create | revoke column-level + comentario drift + rollback simétrico |
| `src/app/(admin)/admin/events/[id]/edit/page.tsx` | Modify | gate `getAuthorizedClient()` pre-fetch (~3 líneas) |
| `tests/integration/characterization.test.ts` | Modify | CHAR-002 invertido (no-fuga DB: 42501 / admin OK) |
| `e2e/characterization.spec.ts` | Modify | CHAR-002 invertido (no-fuga payload RSC: draftMarker ausente) |
| `tests/integration/rls-matrix.test.ts` | Modify | regresión column-level (D4, 5 casos) |
| `README.md` | Modify | L146 fila eliminada + nota; L123 parenthetical |

## Testing Strategy

| Layer | What | How |
|-------|------|-----|
| Integration | no-fuga DB: 42501, `select=*` omite, authenticated 0 filas, admin OK, service OK | `rls-matrix` (D4) + `characterization` invertido (D3) |
| E2E | no-fuga payload RSC: 404 sin `editor-shell`, `draftMarker` ausente | `characterization.spec.ts` invertido (D3) |
| Unit | ninguno nuevo — gate cubierto por E2E + integración (D4) | — |

## Migration / Rollout

Migración aplicada al stack local ANTES de la suite invertida (D5). Verificación local completa (`pnpm test:integration` + `pnpm test:e2e` + `pnpm test` + lint + tsc + build) previa a cualquier entorno compartido. Rollback: grant simétrico 1 línea (migración) + `git revert` del gate y de los tests.

## Open Questions

- None blocking.