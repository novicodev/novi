-- Muro público de canciones para invitación Susana (XV)
-- Tabla pública y compartida: cualquier invitado con el link puede leer y sugerir.
-- Idempotente y aislada: no toca events/guests/projects.

create table if not exists public.susana_songs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  guest_name text check (char_length(guest_name) <= 40),
  song text not null check (char_length(song) between 2 and 80),
  artist text check (char_length(artist) <= 80),
  comment text check (char_length(comment) <= 140)
);

alter table public.susana_songs enable row level security;

-- Público: leer todo y escribir (insert) sin login — es el muro de la fiesta
drop policy if exists "susana_songs_read_all" on public.susana_songs;
create policy "susana_songs_read_all" on public.susana_songs
  for select using (true);

drop policy if exists "susana_songs_insert_all" on public.susana_songs;
create policy "susana_songs_insert_all" on public.susana_songs
  for insert with check (true);

-- No update/delete público (solo service_role podría moderar vía Dashboard)
-- Índices para muro ordenado
create index if not exists susana_songs_created_at_desc_idx
  on public.susana_songs (created_at desc);

comment on table public.susana_songs is 'Muro público de canciones para XV Susana — invitados sugieren canción+artista+comentario, visible para todos.';
