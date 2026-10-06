# Design

`narrative: { opening?, reflection?, transition?, closing? }` replaces the
canonical invitation field. Roles are keys, never an ordered sections array.
Each slot uses a bounded plain-text block with heading, paragraphs, attribution.
Only transition accepts the closed semantic target vocabulary. Heading or
paragraphs must be meaningful; attribution and target cannot create a block.

The compiler maps only existing approved wording to opening and retains its
attribution only when there is wording. Other roles remain absent. Renderer
projection preserves copy and omits invalid bypassed slots atomically. The
existing renderer text-block slot consumes the release-owned role sequence;
beat placement is deferred to #214/#217. Old transitional documents retain
an independent fallback with the same empty-section guard.

Development documents using canonical invitation must be regenerated,
reviewed and approved; no persisted JSON is silently migrated. The maintainer
confirmed no production invitations on 2026-10-05. Projects using Novi outside
the runtime do not freeze this release. No release acceptance is declared.
