# ADR-0006: Schema-Driven Editor + Blob-Embedded config_version

**Status**: Accepted

**Date**: 2026-08-27

**Context**

With the definition layer landed (ADR-0002 amendment, `novi-component-definition-layer` PR-1/PR-2), the editor is generated from per-template definition data and every editor-editable leaf is declared in one place. Two data-loss and one diagnosability problem remained in the config lifecycle:

- **Silent draft reset**: `edit/page.tsx` replaced an unparsable `draft_config` with the template `defaultConfig` merged with row identity — a corrupt draft silently destroyed user data the moment the editor opened.
- **Silent strip on save**: `updateDraftConfig` reported only `issues[0].message`, hiding every other validation problem and forcing save-fix-save-fix loops.
- **No evolution path**: the `invitation-template` spec froze `InvitationConfigSchema` ("MUST NOT change in any way; no migrations of any kind"), so schema growth had no sanctioned mechanism — yet the schema had already grown additively (11 theme tokens, intro/photoShare) without a version marker in stored blobs.

Constraints: vitest is node-env only (no jsdom), so migration logic must be pure functions; CHAR-002 forbids new draft-carrying columns and keeps the auth gate before any draft fetch; render paths must stay permissive (a stray key must never 404 a public page); no DB migration is acceptable for additive schema growth.

**Decision**

1. **Version travels in the blob, not the DB.** `InvitationConfigSchema` gains a root `config_version: z.number().int().default(1)` and `lib/validation/invitation.ts` exports `CURRENT_CONFIG_VERSION` (the schema owns "current"). Un-versioned blobs parse as v1 via the default — additive evolution needs no backfill and no `ALTER TABLE`. `InvitationConfig` is never stored in its own column set; the jsonb shapes are unchanged.

2. **One pure, total, forward-only migrator at the DB read boundaries.** `src/lib/validation/migrations/invitationConfig.ts` exports `MIGRATIONS` (keyed by TARGET version) and `migrateConfig(blob: unknown) → { config, migrated }`. It never throws, does not mutate its input, and is total (non-objects pass through). A chain-completeness test asserts `max(MIGRATIONS keys) === CURRENT_CONFIG_VERSION` and that every intermediate version has a step, so a version bump without its migration step fails `pnpm test` before merge. Future-version blobs (`v > current`) pass through untouched with `migrated: false` — the boundary's Zod schema decides what they mean. It is wired at exactly the 3 DB read boundaries: the edit loader, `publishEvent`, and the public `/[slug]` read. `generateMetadata` is deliberately excluded (failure-tolerant title only; its permissive parse keeps old blobs' titles working).

3. **Strictness exists ONLY at the editor save boundary.** `updateDraftConfig` returns ALL Zod issues as a structured `issues: { path, message }[]` result and writes nothing on failure. Render and publish paths stay permissive single-message (`PUBLISH_VALIDATION_FAILED` unchanged).

4. **Explicit invalid-config state replaces the silent reset.** The edit loader migrates + parses; on failure it renders an explicit invalid-config panel (`configInvalid` prop → `data-testid="config-invalid"`) telling the user nothing was modified. It never substitutes `defaultConfig`. CHAR-002 ordering is untouched: the `getAuthorizedClient()` gate still precedes the draft fetch, and no draft data reaches anonymous surfaces.

**Why (the non-obvious part)**

- Blobs **self-upgrade**: every successful editor save persists the parsed config, which now always carries `config_version: 1`. Reads migrate in memory only; no read path writes back, so read traffic stays side-effect-free.
- **Rollback is safe in both directions.** Forward: pre-PR-3 code strips the unknown `config_version` key via Zod, so blobs written during this change validate on old code. Backward: old v0 blobs parse via `.default(1)` on new code. No data migration exists to undo.
- The `EXEMPTIONS` guard from the definitions completeness test caught the new `config_version` leaf the day it appeared (live drift demonstration during implementation) and it was exempted explicitly as machine-managed — the guard works as designed: schema leaves without an editor surface must be declared, not silent.

**Consequences**

- Positive: the schema can evolve additively with a declared, tested mechanism instead of a spec freeze that was already being eroded; corrupt drafts are visible instead of silently destroyed; editors see every validation problem at once.
- Positive: adding version N is a checklist (bump constant → add `MIGRATIONS[N]` → chain test enforces it), not a research project.
- Negative: one extra function call at three read sites; a reader must know that `migrate → parse` is the canonical read order.
- Neutral: published pages of hard-invalid blobs still 404 (unchanged semantics); stray keys still render.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| DB column `events.config_version` | Version visible in SQL | New draft-carrying column violates CHAR-002 surface discipline; backfill migration; RLS policy review; overkill for one integer already in the blob | Blob-embedded version achieves the same with zero schema change |
| Strict-object validation everywhere | Typos surface loudly | A stray key would 404 public pages and fail publish — destroys the permissive-render invariant | Strictness scoped to the save boundary only |
| Migrator per template (`src/templates/configMigrations.ts`) | Co-located with templates | Templates would import validation logic, breaking the data-only boundary; migrations are schema-scoped, not template-scoped | Lives beside the schema it serves |
| Keep the spec freeze (no versioning) | Zero work | Silent reset + silent strip remain; every additive change erodes the spec further; first breaking change has no mechanism | This change is the declared escape hatch |
| Migrate on write only (no read boundaries) | Fewer call sites | Old drafts stay un-versioned until the next save; publish/public reads of v0 blobs rely on defaults alone — works today but leaves the read path unversioned for future v2 shapes | Read boundaries migrate in memory; costs nothing, future-proofs v2 |

**Related**

- ADR-0002: `docs/adr/0002-data-only-registry-compose-themevars.md` (data-only registry the definitions layer extended; template #3 recipe)
- Change: `novi-component-definition-layer` (spec deltas `invitation-template` MODIFIED ×2 + NEW `config-migration`)
- Implementation anchors: `src/lib/validation/invitation.ts` (`CURRENT_CONFIG_VERSION`), `src/lib/validation/migrations/invitationConfig.ts`, `src/lib/actions/events.ts` (multi-issue `updateDraftConfig`, migrator in `publishEvent`), `src/app/(admin)/admin/events/[id]/edit/page.tsx` + `EditorClientWrapper.tsx` (explicit invalid-config state), `src/app/[slug]/page.tsx` (permissive public read)
