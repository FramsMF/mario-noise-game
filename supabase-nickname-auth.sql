-- Ballomania: вход по игровому никнейму и паролю с 24-часовой сессией.
-- Почта хранится только как контактное поле и не используется для входа.
-- Пароли остаются bcrypt-хешами. Сессионный токен хранится в БД только в виде SHA-256.

create extension if not exists pgcrypto;

create table if not exists public.bal_player_accounts (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  nickname_key text not null unique,
  password_hash text not null,
  email text not null default '',
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bal_player_accounts enable row level security;
revoke all on public.bal_player_accounts from anon, authenticated;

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

-- Удаляем старую версию сохранения, где пароль передавался при каждом сохранении.
drop function if exists public.bal_save_player_profile(text,text,jsonb);

create or replace function public.bal_register_player(
  p_nickname text, p_password text, p_email text, p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_nickname text := left(trim(coalesce(p_nickname,'')), 30);
  v_id uuid;
  v_profile jsonb := coalesce(p_profile, '{}'::jsonb);
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  if length(v_nickname) < 3 then
    raise exception 'Никнейм должен содержать минимум 3 символа.';
  end if;
  if length(coalesce(p_password,'')) < 8 then
    raise exception 'Пароль должен содержать минимум 8 символов.';
  end if;

  insert into public.bal_player_accounts(nickname,nickname_key,password_hash,email,profile)
  values(
    v_nickname,
    lower(v_nickname),
    crypt(p_password, gen_salt('bf',12)),
    left(trim(coalesce(p_email,'')),254),
    jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true)
  )
  returning id into v_id;

  v_profile := jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true);
  v_session_token := encode(gen_random_bytes(32), 'hex');

  delete from public.bal_player_sessions where expires_at <= now();

  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values(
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
exception when unique_violation then
  raise exception 'Этот никнейм уже занят. Выбери другой.';
end;
$$;

create or replace function public.bal_login_player(
  p_nickname text, p_password text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.bal_player_accounts%rowtype;
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  select * into v_row
  from public.bal_player_accounts
  where nickname_key = lower(left(trim(coalesce(p_nickname,'')),30));

  if not found or crypt(coalesce(p_password,''),v_row.password_hash) <> v_row.password_hash then
    raise exception 'Неверный никнейм или пароль.';
  end if;

  v_session_token := encode(gen_random_bytes(32), 'hex');

  delete from public.bal_player_sessions where expires_at <= now();

  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values(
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
$$;

create or replace function public.bal_restore_player(
  p_session_token text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.bal_player_accounts%rowtype;
  v_token_hash text;
  v_expires_at timestamptz;
begin
  if length(coalesce(p_session_token,'')) <> 64 then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_token_hash := encode(
    digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
    'hex'
  );

  -- Получаем запись аккаунта отдельно от срока действия сессии:
  -- PL/pgSQL не разрешает смешивать rowtype и скаляр в одном INTO.
  select a.*
  into v_row
  from public.bal_player_sessions s
  join public.bal_player_accounts a on a.id = s.account_id
  where s.token_hash = v_token_hash
    and s.expires_at > now();

  if not found then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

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
$$;

create or replace function public.bal_save_player_profile(
  p_session_token text, p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.bal_player_accounts%rowtype;
  v_profile jsonb;
  v_token_hash text;
begin
  if length(coalesce(p_session_token,'')) <> 64 then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_token_hash := encode(
    digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
    'hex'
  );

  select a.* into v_row
  from public.bal_player_sessions s
  join public.bal_player_accounts a on a.id = s.account_id
  where s.token_hash = v_token_hash
    and s.expires_at > now();

  if not found then
    raise exception using message = 'SESSION_EXPIRED';
  end if;

  v_profile := jsonb_set(
    coalesce(p_profile,'{}'::jsonb),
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
$$;


-- Версия 2 RPC авторизации. Используется новым клиентом, чтобы исключить
-- конфликт со старыми одноимёнными функциями и устаревшим кэшем схемы.
create or replace function public.bal_register_player_v2(
  p_nickname text, p_password text, p_email text, p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_register_v2$
declare
  v_nickname text := left(trim(coalesce(p_nickname,'')), 30);
  v_id uuid;
  v_profile jsonb := coalesce(p_profile, '{}'::jsonb);
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  if length(v_nickname) < 3 then
    raise exception 'Никнейм должен содержать минимум 3 символа.';
  end if;
  if length(coalesce(p_password,'')) < 8 then
    raise exception 'Пароль должен содержать минимум 8 символов.';
  end if;

  insert into public.bal_player_accounts(nickname,nickname_key,password_hash,email,profile)
  values(
    v_nickname,
    lower(v_nickname),
    crypt(p_password, gen_salt('bf',12)),
    left(trim(coalesce(p_email,'')),254),
    jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true)
  )
  returning id into v_id;

  v_profile := jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true);
  v_session_token := encode(gen_random_bytes(32), 'hex');

  delete from public.bal_player_sessions where expires_at <= now();
  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values(v_id, encode(digest(convert_to(v_session_token, 'UTF8'), 'sha256'), 'hex'), v_expires_at);

  return jsonb_build_object(
    'account_id', v_id,
    'profile', v_profile,
    'session_token', v_session_token,
    'expires_at', v_expires_at
  );
exception when unique_violation then
  raise exception 'Этот никнейм уже занят. Выбери другой.';
end;
$bal_register_v2$;

create or replace function public.bal_login_player_v2(
  p_nickname text, p_password text
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $bal_login_v2$
declare
  v_row public.bal_player_accounts%rowtype;
  v_session_token text;
  v_expires_at timestamptz := now() + interval '24 hours';
begin
  select * into v_row
  from public.bal_player_accounts
  where nickname_key = lower(left(trim(coalesce(p_nickname,'')),30));

  if not found or crypt(coalesce(p_password,''),v_row.password_hash) <> v_row.password_hash then
    raise exception 'Неверный никнейм или пароль.';
  end if;

  v_session_token := encode(gen_random_bytes(32), 'hex');
  delete from public.bal_player_sessions where expires_at <= now();

  insert into public.bal_player_sessions(account_id, token_hash, expires_at)
  values(v_row.id, encode(digest(convert_to(v_session_token, 'UTF8'), 'sha256'), 'hex'), v_expires_at);

  return jsonb_build_object(
    'account_id', v_row.id,
    'profile', v_row.profile,
    'session_token', v_session_token,
    'expires_at', v_expires_at
  );
end;
$bal_login_v2$;

revoke all on function public.bal_register_player_v2(text,text,text,jsonb) from public;
revoke all on function public.bal_login_player_v2(text,text) from public;
grant execute on function public.bal_register_player_v2(text,text,text,jsonb) to anon, authenticated;
grant execute on function public.bal_login_player_v2(text,text) to anon, authenticated;

revoke all on function public.bal_register_player(text,text,text,jsonb) from public;
revoke all on function public.bal_login_player(text,text) from public;
revoke all on function public.bal_restore_player(text) from public;
revoke all on function public.bal_save_player_profile(text,jsonb) from public;

grant execute on function public.bal_register_player(text,text,text,jsonb) to anon, authenticated;
grant execute on function public.bal_login_player(text,text) to anon, authenticated;
grant execute on function public.bal_restore_player(text) to anon, authenticated;
grant execute on function public.bal_save_player_profile(text,jsonb) to anon, authenticated;

-- Обновляем кэш схемы PostgREST.
notify pgrst, 'reload schema';
