# ADDED Requirements

## Requirement: Readable identity for new commercial conversions

When an administrator confirms a new request as a project, the system MUST suggest a slug from the confirmed event name. It MUST normalize accents, lowercase ASCII characters and hyphen separators, produce 3–60 characters, avoid application routes, and allow review/editing before confirmation. A manual choice MUST survive later name edits until reset explicitly.

The confirmation transaction MUST allocate an unused slug across projects, events, organizer accounts and guest lists, append sequential suffixes when necessary, and keep the final slug identical in project, event and any supplied invitation configuration. Concurrent conversions MUST not fail solely because they requested the same slug. The response MUST report the allocated slug.

### Scenario: Concurrent duplicate names

- GIVEN two new qualified requests with the same confirmed event name
- WHEN both conversions execute concurrently
- THEN they receive distinct readable slugs with a numeric suffix where needed
- AND a retry returns the original project's allocated slug without renaming it

### Scenario: Existing identity preservation

- GIVEN an existing project, event, guest list or organizer account
- WHEN this feature is released or another request is converted
- THEN its UUID, slug, public links, storage paths and credentials remain unchanged

### Scenario: Intake promotion

- GIVEN an intake with a future project UUID, media paths and a derived invitation configuration
- WHEN a collision changes the suggested slug during conversion
- THEN the future project UUID and media paths remain stable
- AND the configuration's event slug matches the final project/event slug

This change does not introduce event renaming, redirects, new commercial grants or automatic onboarding activation.
