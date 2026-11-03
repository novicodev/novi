-- Additive event identity. No row rewrites, grants or RLS changes.
alter table public.service_requests drop constraint service_requests_event_type_check;
alter table public.service_requests add constraint service_requests_event_type_check
  check (event_type in ('boda', 'xv', 'cumpleanos', 'otro', 'first-communion'));
