# Rosa ceremonial release (#296)

Implement ADR-0030: a reusable authored composition, exact registry dispatch,
strict release schema, canonical-source compiler, and shared publication/render
boundaries. Keep Shared semantics and legacy isolation. No generic plugins.

Requirements:
- Compile synthetic abundant/reduced sources with one JSX/CSS release.
- Settings are closed and revisioned; no brief or section-builder required.
- Scope/consent validate project media; public copies use opaque paths.
- Authenticated preview and public projection use the persisted document.
- No map/RSVP without an approved executable payload. No music/Novi RSVP claims.
- Optional content disappears atomically, headings and keyboard order stay valid.
- Compare 320/390/768/1440 captures against Astro; record substitutions and obtain
  human visual acceptance before asserting commercial fidelity.
- Retain Shared, transitional and legacy tests, reject unknown releases.

#278 consumes `RosaProductionSettingsSchema`, `CompileRosaInput`, the serializable
manifest and `compileRuntimeConfig`. It owns project settings persistence, trusted
commercial mapping, editing and end-to-end operator publication. No speculative
storage of these settings is introduced here.
