# ADR 0025: Release-owned composition beats and frame contract

- Status: proposed for review with issue #214
- Date: 2026-10-05
- Issue: https://github.com/novicodev/novi/issues/214
- Depends on: ADR-0018, ADR-0024 and merged #213 (PR #279)

## Context and release boundary

The current layout catalog orders primitives, and the current renderer makes
most primitives independent regions. The reviewed corpus audit identifies
meaningful groups: moments/countdown, venue/map and RSVP/closing. Defining
those relationships requires a closed grammar before new visual variants.

The maintainer confirmed in this session that there are no production customer
invitations; use of Novi capabilities outside Shared Runtime does not freeze
`shared-runtime@1`. No explicit release acceptance was found. This issue adds
internal release definitions only: it does not change serialized vocabulary,
compiler decisions, published snapshots, renderer interpretation or CSS.
It does not declare a freeze event. Adoption of these beats belongs to #217.

## Decision

`src/invitations/runtime/composition/` owns pure contracts, a source-derived
profile and a recursively frozen TypeScript catalog. It has no component
imports, UI, endpoint or project-supplied presentation controls.

| Contract | Closed values |
| --- | --- |
| SurfaceRole | canvas, soft, contrast, media |
| Density | compact, balanced, spacious |
| ContentWidth | text, content, wide, full |
| Alignment | start, center |
| SectionLayout | stack, split, cluster, feature |
| Transition | continuous, rule, surface-shift, media-release |

A `CompositionBeat` has a closed ID, unique semantic slots and every frame
property above, including `transitionFromPrevious` and `omitWhenEmpty: true`.
A `CompositionPlan` has key/revision, a hero-contract reference, fixed beats
and explicit `ContentProfileConstraint`. A plan cannot contain duplicate beat
IDs or place one semantic slot into multiple beats. Hero must be first.
These schemas validate release definitions, not project-authored documents.
The executable resolver accepts only a catalog identity and validated profile,
never caller-provided beats, visibility or ordering.

Semantic slots cover hero, structured request greeting, all four narrative
roles, moments, countdown, venue, map, details, gallery, RSVP and footer.
Music, gift, songRequest and guestRsvp are reserved semantics. Their presence
in a definition never grants behavior or accepts a new payload. Current gift
instructions remain in details; the standalone gift slot stays unavailable.
Gallery availability counts existing authorized image references and does not
grant upload, lightbox or a new commercial capability.

## Identities and compatibility

The new internal `CompositionPlanReference` uses the four existing layout
keys with revision 1. It is derived from `design.composition.layoutKey` and
the release-owned catalog revision. The JSON shape remains unchanged; neither
beats nor an additional reference field is persisted in #214. This reference
is distinct from the existing `design.plan` brief-adapter identity.
The catalog covers portrait-ceremony, garden-editorial, night-editorial and
artwork-celebration. Each hero reference names its existing hero identity at
revision 1; this is not a safe-area implementation or a new hero treatment.
#216 owns the future concrete hero-contract definitions.

Visual world and composition are separate inputs. The initial tuple table
preserves only mappings delivered by `resolveDesignConfig`:

| Visual world | Composition identity |
| --- | --- |
| rosa_ceremonial | portrait-ceremony@1 |
| cielo_de_ensueno | portrait-ceremony@1 |
| noche_de_gala | portrait-ceremony@1 |
| jardin_encantado | garden-editorial@1 |
| tierra_editorial | portrait-ceremony@1 |

The night/artwork grammar definitions remain directly addressable by their
existing identities, but do not introduce a new world-selection policy. A
world/plan pair outside this table fails closed rather than changing or
falling back to another plan. Tests compare every tuple with the live brief
adapter to detect drift. This deliberately does not infer that a world's
name selects a similarly named layout.

All four definitions support the current canonical profile: one to three
moments; zero or more of the four narrative roles; known detail kinds;
optional hero media; at most 24 asset references; the three currently typed
canonical capabilities. Unsupported profiles and identities fail closed.
Palette, typography, visual-world rules, theme overrides and asset treatments
are not resolved by this grammar.

## ContentProfile and source ownership

`deriveContentProfile` validates the existing ContentConfig/CapabilityConfig
contracts and asset roles before summarizing:

- moment count and available narrative roles;
- the optional semantic transition target;
- dressCode, reservedColors, gifts and meaningful note presence;
- hero-media presence and gallery count;
- enabled canonical capability identities with their validated payloads;
- safe venue-map availability and meaningful explicit footer content.

No event name, slug, copy, CSS, palette, guest identity, asset URL, private path,
brief prose or entitlement record enters the profile. It is recomputed, never
persisted, and does not replace authorization, consent or project isolation.
The existing compiler and publication guards remain the authority for those
checks. Reserved capability vocabulary is rejected by the existing schema.

## Omission and future SectionFrame

`resolveCompositionBeats` filters unavailable slots in each catalog group. If
a group has no slots, the entire resolved beat disappears, including its frame,
surface and transition metadata. A partial group retains only available slots:
closing alone may retain response without rendering an RSVP control. Empty
narrative never becomes available through attribution alone.
A targeted narrative transition is omitted when its semantic destination has
no available content. Untargeted meaningful transition copy remains available.
Neither rule changes source wording or manufactures a destination.

Guest greeting requires both the canonical guest-personalization capability
and a meaningful guest name from the trusted request loader. The request guest
is an ephemeral resolver input, never part of ContentProfile or a snapshot.

`SectionFrame` is a strict data contract, not a React implementation. #217
must translate each retained frame to the renderer and recheck final rendered
slot content before creating any wrapper, padding, divider or transition.
An empty final render must return null. The current renderer and its DOM have
not adopted this grammar, so this issue claims contract-level omission tests,
not a new rendered visual layout or a public rollout.

## Verification, operations and alternatives

Tests cover exact vocabularies, catalog exhaustiveness, hero references,
unique slots/IDs, nested catalog immutability, 1–3 moments, all optional
canonical capability combinations, narrative/target availability, asset bounds,
world tuples, actual persisted-schema rejection and source scans. Existing
renderer tests remain regression coverage for unchanged runtime behavior.
No SQL migration, RLS, Storage, environment change or data operation is needed.
Reverting the internal module/documents is sufficient; no stored document needs
regeneration for #214. A later adoption must reassess ADR-0018's release gate.

Rejected alternatives:

- Persisting sections/beats or letting a brief choose order/visibility: exposes
  a page builder instead of reproducible release-owned composition.
- Inferring world-to-layout policy from similar names: changes delivered
  brief mappings without an approved product decision.
- Implementing CSS or SectionFrame now: mixes the grammar contract with
  surfaces, hero constraints and renderer adoption assigned to later issues.
