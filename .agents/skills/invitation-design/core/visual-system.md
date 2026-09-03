# Visual Contract

Select exactly one row in `themes/visual-systems.md`, then instantiate it as a `VisualSystem`. A row is a contract, not a palette mood board.

```ts
interface VisualSystem {
  id: string;
  palette: { primary: string; secondary: string; background: string[]; accent: string; text: string };
  typography: { display: string; body: string; accent?: string };
  surfaces: { allowed: string[]; default: string; sequence: string[] };
  motifs: MotifDefinition[]; texture: TextureDefinition | null;
  borders: BorderDefinition; radius: RadiusScale; spacing: SpacingScale; motion: MotionProfile;
}
```

## Contract rules

- Row fields are authoritative over generic composition defaults. A row with `ambient: none` may not gain stars or butterflies.
- Inheritance means every section uses the selected palette, typography roles, motif family, texture, border language, spacing scale, and motion profile. It does **not** mean repeating an identical background.
- Use only `surfaces.allowed`; use `surfaces.sequence` to alternate surfaces deliberately where the row permits it. Section contrast and readability take precedence over literal alternation.
- Use two or three chromatic hues plus neutrals and one metallic accent. Use at most three font families: display, body, and optional accent/script only for names.
- A theme absent from the library requires a proposed visual system and client confirmation. Until confirmed, use `neutral-pending`: no ambient motif and restrained neutral surfaces.
