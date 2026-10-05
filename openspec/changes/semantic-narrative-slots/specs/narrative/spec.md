# Narrative requirements

## Requirement: Closed source-independent roles

Content MUST accept only opening, reflection, transition and closing named
slots. It MUST NOT carry presentation fields, hosts or guest identity.

### Scenario: Approved message
- GIVEN the canonical source has approved wording
- WHEN compiled
- THEN opening contains the exact wording and associated attribution
- AND other roles are absent, regardless of brief or capabilities

### Scenario: Missing or unapproved wording
- GIVEN no approved narrative message is present
- WHEN compiled and rendered
- THEN narrative is empty and no narrative section or attribution is emitted

## Requirement: Meaningful bounded content

A block MUST contain a meaningful heading or paragraph. Empty strings,
whitespace-only strings, markup, unknown fields and orphaned attribution MUST
fail schema validation. A caller bypassing validation MUST have its invalid
slot omitted atomically by renderer projection.

### Scenario: Residual signature regression
- GIVEN paragraphs are empty and only a signature/attribution exists
- WHEN projected or rendered
- THEN no wrapper, padding, divider, signature node or narrative whitespace exists

## Requirement: Semantic transition target

Only transition MAY have a target, limited to moments, venue, rsvp and gallery.
Targets MUST NOT enable capabilities, create arbitrary anchors or control order.

### Scenario: Unknown target or crossed role field
- GIVEN an arbitrary anchor, music target or a target on opening
- WHEN validated
- THEN the document is rejected

## Requirement: Pre-freeze replacement

Old canonical invitation documents MUST be rebuilt from owning sources and
reapproved; invalid or hybrid documents MUST fail closed. The transitional
schema MUST remain separate from the canonical compiler contract.
