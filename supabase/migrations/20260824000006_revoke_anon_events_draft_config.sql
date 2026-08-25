-- CHAR-002 fix: anon pierde lectura de draft_config a nivel columna.
-- RLS es ROW-level únicamente; auto_expose_new_tables=true otorga a anon
-- SELECT de TODAS las columnas por defecto (grant table-level). Un revoke
-- column-level aislado NO frena ese grant table-level (PostgreSQL resuelve
-- la columna por el grant de tabla), así que la frontera real exige el
-- patrón de service_requests (00001): revoke table-level + re-grant de la
-- superficie publicada columna a columna. NO re-grantear draft_config:
-- vigente hasta la migración de grants explícita (pre-2026-10-30) — esa
-- migración MUST NOT re-exponer draft_config a anon (el gate de página es
-- defensa, no sustituto).
revoke select on public.events from anon;
grant select (id, slug, name, template, type, status, published_config,
  published_at, updated_at, created_at) on public.events to anon;

-- Rollback simétrico (revert del commit de esta migración):
--   grant select on public.events to anon;
