-- УСТАРЕВШИЙ SQL.
-- Текущая версия Ballomania сохраняет игровой профиль в user_metadata Supabase Auth.
-- Выполнять этот файл для актуальной версии игры не требуется.
-- Таблица public.bal_rpg_profiles остаётся в проекте и не удаляется автоматически.

-- Ballomania: серверные сохранения персонажа
-- Выполнить один раз в Supabase Dashboard -> SQL Editor.

create table if not exists public.bal_rpg_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 30),
  race text not null default 'human',
  class text not null default 'mage',
  coins bigint not null default 0 check (coins >= 0),
  hp integer not null default 100 check (hp between 0 and 100),
  x double precision not null default 2400,
  y double precision not null default 1920,
  inventory jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.bal_rpg_profiles enable row level security;

drop policy if exists "Players can read their own RPG profile" on public.bal_rpg_profiles;
create policy "Players can read their own RPG profile"
  on public.bal_rpg_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Players can create their own RPG profile" on public.bal_rpg_profiles;
create policy "Players can create their own RPG profile"
  on public.bal_rpg_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Players can update their own RPG profile" on public.bal_rpg_profiles;
create policy "Players can update their own RPG profile"
  on public.bal_rpg_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.bal_rpg_profiles to authenticated;
