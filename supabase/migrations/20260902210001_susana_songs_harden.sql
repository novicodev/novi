-- Harden susana_songs: solo select + insert público, sin update/delete
revoke all on public.susana_songs from anon, authenticated, public;
grant select, insert on public.susana_songs to anon, authenticated;

-- Asegura RLS (ya habilitado)
alter table public.susana_songs enable row level security;

-- Recrea policies por si faltaban (idempotente)
drop policy if exists "susana_songs_read_all" on public.susana_songs;
create policy "susana_songs_read_all" on public.susana_songs
  for select using (true);

drop policy if exists "susana_songs_insert_all" on public.susana_songs;
create policy "susana_songs_insert_all" on public.susana_songs
  for insert with check (true);
