# Fact Contract

Use three separate objects. Never move a value from `preferences` or `designPlan` into `facts` without client confirmation.

```ts
interface InvitationBrief {
  facts: {
    celebrant: string | null; eventType: string | null; date: string | null;
    time: string | null; timezone: string | null; venue: string | null;
    location: string | null; mapUrl: string | null; rsvpContacts: string[];
    rsvpDeadline: string | null; dressCode: string | null; reservedColors: string[];
    gifts: string | null; families: string[]; music: string | null; gallery: string[];
  };
  preferences: { theme: string | null; colors: string[]; references: string[]; avoid: string[] };
  designPlan: { direction: string; motifFamily: string; surfaceStrategy: string; motionProfile: string };
}
```

## Invariants

- `facts` are client-provided truth. Never invent names, spellings, dates, times, time zones, venue/address/map URL, phones, dress code, reserved colors, gifts wording, music, hashtags, or gallery photos.
- Preserve `null` for an unknown fact. Render it through a semantic placeholder, never as invented copy or a broken control.
- `preferences` may be incomplete, conflicting, or unconfirmed. Surface conflicts to the client rather than silently treating them as facts.
- `designPlan` is creative and derived. It may propose a direction, but cannot override a fact, preference, or higher-order rule.

## Semantic pending state

Use stable machine-readable pending markers, for example:

```html
<span data-novi-placeholder="event.date">Fecha por confirmar</span>
<button disabled aria-describedby="rsvp-pending" data-novi-placeholder="event.rsvp">RSVP por confirmar</button>
```

The marker key must identify the missing fact (`event.date`, `event.venue`, `event.rsvp`, etc.). At delivery, enumerate all pending keys so another system can count and resolve them. A pending map or RSVP must be disabled or omitted; core information should remain legible.
