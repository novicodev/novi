# Shared Runtime v1 — diseño del contrato

## Scope

Este cambio define solamente los tipos y validadores de `shared-runtime@1`.
No agrega renderer, loader, rutas, UI, migraciones SQL ni publicación.

## Contrato

- Unión de compatibilidad: documento legacy sin `schemaVersion` o documento
  Shared con `schemaVersion: 1` y release exacto `shared-runtime@1`.
- Datos separados: `facts`, `content`, `capabilities`, `designPreferences`,
  `resolvedDesignPlan`, `layoutKey`, `variants`, `themeTokens`, `assets` y
  `provenance`.
- `content` tiene slots nombrados. El orden queda propiedad del futuro renderer;
  no existe una lista de secciones.
- Layout, plan, variante y token usan catálogos cerrados. Las combinaciones de
  layout/plan/hero son explícitas, no inferidas desde precedentes bespoke.
- Los assets son IDs, rol y texto alternativo. Nunca se serializan URLs, rutas
  privadas, URLs firmadas ni estado del editor.

## Compatibilidad

`catalina-xv@1` e `isabella-jardin-luz@1` permanecen en la rama legacy y sus
loaders literales siguen siendo los únicos cargables. `shared-runtime@1` valida
su contrato pero no se registra: no se vuelve publicable ni servible hasta que
un issue posterior implemente su renderer. Por tanto, el cambio no toca los
snapshots existentes ni requiere migración por invitación.
