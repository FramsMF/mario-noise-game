-- Запусти этот файл целиком в Supabase Dashboard -> SQL Editor после
-- supabase-nickname-auth.sql. Он обязателен для восстановления И СОХРАНЕНИЯ
-- профиля: клиент вызывает bal_restore_player_v2 и bal_save_player_profile_v2.
-- Не удаляет аккаунты, игровые профили или существующие сессии.

create extension if not exists pgcrypto;

-- Таблица для безопасного хранения SHA-256 хешей 24-часовых токенов.
create table if not exists public.bal_player_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.bal_player_accounts(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

alter table public.bal_player_sessions
  add column if not exists last_used_at timestamptz not null default now();

create index if not exists bal_player_sessions_account_id_idx
  on public.bal_player_sessions(account_id);

create index if not exists bal_player_sessions_expires_at_idx
  on public.bal_player_sessions(expires_at);

alter table public.bal_player_sessions enable row level security;
revoke all on public.bal_player_sessions from anon, authenticated;

create or replace function public.bal_login_player_v2(
  p_nickname text,
  p_password text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_login_player_v2$
declare
  v_row public.bal_player_accounts%rowtype;
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  select *
    into v_row
  from public.bal_player_accounts
  where nickname_key = lower(left(trim(coalesce(p_nickname, '')), 30));

  if not found
     or crypt(coalesce(p_password, ''), v_row.password_hash) <> v_row.password_hash then
    raise exception 'Неверный никнейм или пароль.';
  end if;

  v_session_token := encode(gen_random_bytes(32), 'hex');

  delete from public.bal_player_sessions
  where expires_at <= now();

  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values (
    v_row.id,
    encode(digest(convert_to(v_session_token, 'UTF8'), 'sha256'), 'hex'),
    v_expires_at
  );

  return jsonb_build_object(
    'account_id', v_row.id,
    'profile', v_row.profile,
    'session_token', v_session_token,
    'expires_at', v_expires_at
  );
end;
$bal_login_player_v2$;

create or replace function public.bal_register_player_v2(
  p_nickname text,
  p_password text,
  p_email text,
  p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_register_player_v2$
declare
  v_nickname text := left(trim(coalesce(p_nickname, '')), 30);
  v_id uuid;
  v_profile jsonb := coalesce(p_profile, '{}'::jsonb);
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  if length(v_nickname) < 3 then
    raise exception 'Никнейм должен содержать минимум 3 символа.';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'Пароль должен содержать минимум 8 символов.';
  end if;

  insert into public.bal_player_accounts(
    nickname, nickname_key, password_hash, email, profile
  )
  values (
    v_nickname,
    lower(v_nickname),
    crypt(p_password, gen_salt('bf', 12)),
    left(trim(coalesce(p_email, '')), 254),
    jsonb_set(v_profile, '{nickname}', to_jsonb(v_nickname), true)
  )
  returning id into v_id;

  v_profile := jsonb_set(v_profile, '{nickname}', to_jsonb(v_nickname), true);
  v_session_token := encode(gen_random_bytes(32), 'hex');

  delete from public.bal_player_sessions
  where expires_at <= now();

  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values (
    v_id,
    encode(digest(convert_to(v_session_token, 'UTF8'), 'sha256'), 'hex'),
    v_expires_at
  );

  return jsonb_build_object(
    'account_id', v_id,
    'profile', v_profile,
    'session_token', v_session_token,
    'expires_at', v_expires_at
  );
exception
  when unique_violation then
    raise exception 'Этот никнейм уже занят. Выбери другой.';
end;
$bal_register_player_v2$;


create or replace function public.bal_restore_player_v2(
  p_session_token text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_restore_player_v2$
declare
  v_row public.bal_player_accounts%rowtype;
  v_token_hash text;
  v_expires_at timestamptz;
begin
  if length(coalesce(p_session_token, '')) <> 64 then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_token_hash := encode(
    digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
    'hex'
  );

  -- Сначала читаем составную запись аккаунта в rowtype-переменную.
  select a.*
    into v_row
  from public.bal_player_sessions s
  join public.bal_player_accounts a on a.id = s.account_id
  where s.token_hash = v_token_hash
    and s.expires_at > now();

  if not found then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  -- Срок действия читаем отдельно: PL/pgSQL не принимает rowtype
  -- переменную вместе с другими целями в одном INTO.
  select s.expires_at
    into v_expires_at
  from public.bal_player_sessions s
  where s.token_hash = v_token_hash
    and s.account_id = v_row.id
    and s.expires_at > now();

  if not found then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  update public.bal_player_sessions
  set last_used_at = now()
  where token_hash = v_token_hash;

  return jsonb_build_object(
    'account_id', v_row.id,
    'profile', v_row.profile,
    'expires_at', v_expires_at
  );
end;
$bal_restore_player_v2$;

create or replace function public.bal_save_player_profile_v2(
  p_session_token text,
  p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_save_player_profile_v2$
declare
  v_row public.bal_player_accounts%rowtype;
  v_profile jsonb;
  v_token_hash text;
begin
  if length(coalesce(p_session_token, '')) <> 64 then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_token_hash := encode(
    digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
    'hex'
  );

  select a.*
    into v_row
  from public.bal_player_sessions s
  join public.bal_player_accounts a on a.id = s.account_id
  where s.token_hash = v_token_hash
    and s.expires_at > now();

  if not found then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_profile := jsonb_set(
    coalesce(p_profile, '{}'::jsonb),
    '{nickname}',
    to_jsonb(v_row.nickname),
    true
  );

  update public.bal_player_accounts
  set profile = v_profile, updated_at = now()
  where id = v_row.id;

  update public.bal_player_sessions
  set last_used_at = now()
  where token_hash = v_token_hash;

  return jsonb_build_object(
    'account_id', v_row.id,
    'profile', v_profile
  );
end;
$bal_save_player_profile_v2$;

revoke all on function public.bal_login_player_v2(text, text) from public;
revoke all on function public.bal_register_player_v2(text, text, text, jsonb) from public;

grant execute on function public.bal_login_player_v2(text, text) to anon, authenticated;
grant execute on function public.bal_register_player_v2(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.bal_restore_player_v2(text) to anon, authenticated;
grant execute on function public.bal_save_player_profile_v2(text, jsonb) to anon, authenticated;


notify pgrst, 'reload schema';

-- Проверка: должны вернуться две функции и таблица сессий.
select to_regclass('public.bal_player_sessions') as sessions_table;

select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_arguments(p.oid) as arguments,
  pg_get_function_result(p.oid) as result_type
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'bal_login_player_v2',
    'bal_register_player_v2',
    'bal_restore_player_v2',
    'bal_save_player_profile_v2'
  )
order by p.proname;
