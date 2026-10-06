# Design

- `composition/contracts.ts`: strict Zod vocabulary, semantic slots, beat/plan,
  frame, profile and compatibility contracts. Reserved slots have no payload.
- `composition/contentProfile.ts`: summary of validated Content/Capabilities
  and authorized normalized asset roles; no facts, copy or identity values.
- `composition/catalog.ts`: frozen release-owned beat definitions, reference
  lookup, closed world tuple resolution and atomic omission of empty groups.

The internal plan reference reuses `design.composition.layoutKey` plus catalog
revision 1. No serialized property changes. Existing `design.plan` remains the
brief-adapter identity; it is not the new composition-plan reference.

Initial world tuples match current brief-v3 mappings. Night/artwork definitions
are available under existing identities but have no newly inferred world tuple.
No automatic selection or compiler/renderer integration is added.

Profiles validate 1–3 moments, available narrative/detail kinds, hero/gallery
counts, canonical executable capabilities, Maps/footer presence and semantic
transition targets. A target whose destination is absent cannot make a
transition beat visible. Request greeting also requires actual trusted guest
content; identity never enters the profile.

Every resolved beat carries only its available slots and strict frame metadata.
Empty groups produce no frame. Future SectionFrame implementation must also
return null when final rendered content is empty; this issue supplies no React
component or CSS translation. See ADR-0025 for detailed ownership and rollout.
