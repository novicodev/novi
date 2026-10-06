# Design

The strict SemanticSurfacesSchema describes complete role/state colors.
Palette formulas derive those roles; isSemanticSurfacesContrastSafe checks them.
The theme resolver calls this gate and returns the internal surface catalog.
resolveBeatSurface/resolveSurfaceTokens select by the declared role only.
Global onAction fixes current primary-backed primitives without adopting beats.

No persisted field, migration, new dependency, source fact or capability changes.
Existing overrides can now fail stricter validation and require regeneration
rather than automatic mutation. ADR 0026 owns the full rationale and boundaries.
