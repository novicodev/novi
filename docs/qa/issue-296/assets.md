# Release asset record

`public/invitation-releases/rosa-ceremonial/v1/` is a retained release directory.
Binary SHA-256 and sizes are pinned in `tests/fixtures/runtime/rosa-v1-assets.json`.

- `rosa-tul.svg`: original Novi vector authored as code for #296: layered petal
  rosettes, botanical stems and translucent ribbon paths; no embedded images,
  scripts, external resources, client content or copied demo image. 820×1000,
  cover on hero and decorative venue panel. Background color remains if absent.
  Intentionally substitutes the demo's raster floral/tulle art; acceptance pending.
- Fonts: unmodified full regular font binaries retrieved 2026-10-14 through the
  Google Fonts CSS API, paired with each family's license fetched from
  `https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/OFL.txt`.
  License text is retained with LF line endings and trailing spaces normalized.
  Retain the OFL files when redistributing. No runtime Google Fonts dependency.
  Families: Italianno, Playfair Display, Parisienne, Cormorant Garamond, DM Sans,
  DM Mono. Script/display pair is selected from the manifest; body/meta shared.
  Fonts are prefixed `Rosa` in CSS; cursive/Georgia/Arial/monospace are fallbacks.
- Synthetic QA media A/B: existing `public/novi-assets/v1/gardenia-corners.png`
  and `watercolor-wash.png`, declared Novi original in the rights-reviewed catalog
  (`runtime/noviAssets/catalog.ts`). Used only as representative authorized
  synthetic uploads to private project assets, classified and consented per
  fixture, then copied by the real compensated publisher. Not real people or
  licensed third-party/client photographs. Original dimensions 1254×1254.

No rights inference is made from the Astro demo. Its original deployment and
files remain unchanged. Release manifest is serializable and uses a closed
artwork identity; configs cannot supply source URLs, font names or CSS.

Budget: initial release decoration <40 KiB; selected font set <600 KiB full TTF
(uncompressed; browser transfer compression depends on hosting); one project
hero only, recommended <=500 KiB WebP with a sensible focal crop. QA uses large
PNG originals to prove real media delivery, not to prescribe production uploads.
Lazy advanced gallery/music are absent; countdown is the only local client island.
Measure actual resources during browser QA; report QA image overage separately.
