# Delta for public-invitation

## ADDED Requirements

### Requirement: Project Slug Resolution via published_invitations

The public route `/[slug]` MUST resolve `projects.slug` (UNIQUE) as the primary slug space: the RSC queries the `published_invitations` view (anon client) with `where slug = :slug` and reads the linked `events.published_config` plus `template_key` (= `templates.definition_ref`, a registry `TemplateId`). The template MUST be resolved generically via `getRenderer(template_key)` — no template-id literals; unknown key → `notFound()`. Legacy `events.slug` rows (`project_id IS NULL`) MUST keep resolving through the same view's UNION ALL branch. `isBlockedSlug(slug)` MUST be evaluated before any DB query. The read boundary MUST run `migrateConfig` + `InvitationConfigSchema.safeParse` before rendering. Private-first posture is UNCHANGED: a project or event with `status != 'published'` (Sprint 1: everything is `draft`) MUST return `notFound()` (404) and MUST never expose editable blobs.

#### Scenario: Published project renders via projects.slug

- GIVEN a project `status='published'` with slug `salome-port` and valid `published_config`
- WHEN `GET /salome-port`
- THEN the RSC resolves `projects.slug` through `published_invitations`, renders via `getRenderer(template_key)` (definition_ref), and never reads `invitation_config`/`draft_config`

#### Scenario: Draft project 404

- GIVEN a project with `status='draft'` (Sprint 1 state)
- WHEN `GET /<project-slug>`
- THEN returns 404; the draft blob is never fetched nor leaked

#### Scenario: Legacy event slug still resolves

- GIVEN a legacy event `events.slug='valentina-xv'` with `project_id IS NULL` and `status='published'`
- WHEN `GET /valentina-xv`
- THEN resolves via the view's UNION ALL legacy branch and renders `published_config` with `events.template`

#### Scenario: Blocked slug short-circuits

- GIVEN request `/admin` o `/api`
- WHEN `[slug]/page.tsx` evalúa `isBlockedSlug(slug)`
- THEN retorna `notFound()` antes de consultar DB

#### Scenario: Unknown or invalid template 404

- GIVEN a published row whose `definition_ref` is not in the registry
- WHEN the page resolves the renderer
- THEN returns `notFound()` without crash or leak