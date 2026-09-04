# Brief and Facts

Maintain three distinct bodies of information:

- **`facts`:** client- or Novi-confirmed truth.
- **`preferences`:** tastes, references, dislikes, constraints, and unresolved wishes.
- **`designPlan`:** creative decisions derived from the brief. This contains the creative artifact and section choreography; it is not factual event data.

Never copy a value from `preferences` or `designPlan` into `facts` without confirmation. Preserve unknown values as unknown. Do not invent names, spellings, dates, times, time zones, addresses, map URLs, phone numbers, dress code, reserved colors, gifts wording, music, hashtags, guest identity, or photographs.

`Brief` means whatever trustworthy input is available for the current task: a completed onboarding, a message, a few facts, uploaded references, an existing invitation, or a combination. Do not require a formal Novi brief before beginning design work.

## Sparse-input draft mode

Proceed when the available information is sufficient to create a useful design without fabricating event facts. Names, an event type or occasion, a date, color preferences, or a small set of visual references can be enough; no universal minimum field list applies.

- Record known information in `facts` and tastes/references in `preferences`.
- Mark unconfirmed capabilities and factual gaps; do not repeatedly ask for information that is unnecessary for the requested draft.
- Omit unavailable optional sections or use appropriate review-only pending states.
- Block only the feature or action that materially depends on missing information. For example, an unknown RSVP contact blocks a working RSVP link, not the entire visual draft.
- Distinguish draft completion from publication readiness and list publication-blocking facts separately.
- Creative copy may establish atmosphere when it makes no factual or personal claim. Do not invent family history, relationships, quotations, venue details, promises, or biographical narrative.

## Brief output

Before Creative Direction, identify as much as the available input supports:

- confirmed facts and their source;
- contracted capabilities such as RSVP, guest identity, map, gallery, music, gifts, or countdown;
- preferences and references;
- explicit things to avoid;
- missing, conflicting, or unverified information;
- facts that must be resolved before publication.

An uploaded image can be a visual reference without being an authorized production asset. Record its role, and verify ownership or permitted use before shipping it.

Do not force this into a universal schema when the platform already owns canonical models. In Novi, map these concepts onto the verified onboarding, project brief, and invitation configuration contracts rather than creating parallel persistence.

## Semantic pending state

Use stable machine-readable markers for required facts that are intentionally shown as pending, for example:

```html
<span data-novi-placeholder="event.date">Fecha por confirmar</span>
```

The marker identifies the missing fact, such as `event.date` or `event.venue`. A missing map or RSVP target must not produce a live broken action.

Semantic tracking does not require every missing optional capability to become a visible section. Distinguish:

- authoring/editor preview;
- required pending information appropriate to show;
- optional absent content that should be omitted;
- publication-blocking facts.

Enumerate unresolved facts and placeholders at delivery.
