# ADR 0020: Versioned reusable Novi asset catalog

- Status: accepted
- Date: 2026-09-24
- Roadmap: `SR-P0-07`

## Decision

Novi-owned decorative media lives in a versioned, closed repository catalog.
Each manifest entry has an immutable `assetKey`, catalog version, format,
intrinsic dimensions/aspect ratio, transparency, provenance, license, semantic
role, and explicit allowed placements. The initial catalog records every entry
as `Novi original` for both provenance and license.

The catalog accepts SVG for simple geometric decoration and raster PNG or WebP
for art that benefits from alpha-preserving detail. A format is metadata, not a
caller-controlled URL or rendering instruction.

`DesignConfig.decorations` may reference only catalog `assetKey` values and the
four closed semantic placements: `hero-corners`, `section-divider`,
`section-ornament`, and `background-texture`. One decoration may occupy each
placement. The renderer owns the responsive anchors, sizing, stacking,
non-interactive treatment, and missing-asset fallback.

## Consequences

- `project_assets` continues to hold only client-specific media, ownership,
  consent, and intent. A project asset ID, path, filename, or URL cannot enter
  the Novi catalog or `DesignConfig.decorations`.
- The initial PNG assets are kept in `public/novi-assets/v1/`; their catalog
  keys, rather than their paths, are the public configuration surface.
- Adding, changing, or retiring a catalog entry requires a new versioned key,
  manifest metadata, visual review, and tests. Existing key semantics are not
  silently repointed.
