-- Ballomania: вход по игровому никнейму и паролю.
-- Почта хранится только как контактное поле и не используется для входа.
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

create or replace function public.bal_register_player(
  p_nickname text, p_password text, p_email text, p_profile jsonb
) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_nickname text := left(trim(coalesce(p_nickname,'')), 30);
  v_key text;
  v_id uuid;
  v_profile jsonb := coalesce(p_profile, '{}'::jsonb);
begin
  if length(v_nickname) < 3 then raise exception 'Никнейм должен содержать минимум 3 символа.'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Пароль должен содержать минимум 8 символов.'; end if;
  v_key := lower(v_nickname);
  insert into public.bal_player_accounts(nickname,nickname_key,password_hash,email,profile)
  values(v_nickname,v_key,extensions.crypt(p_password,extensions.gen_salt('bf',12)),left(trim(coalesce(p_email,'')),254),
    jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true))
  returning id into v_id;
  return jsonb_build_object('account_id',v_id,'profile',jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true));
exception when unique_violation then
  raise exception 'Этот никнейм уже занят. Выбери другой.';
end;
$$;

create or replace function public.bal_login_player(p_nickname text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v_row public.bal_player_accounts%rowtype;
begin
  select * into v_row from public.bal_player_accounts
  where nickname_key = lower(left(trim(coalesce(p_nickname,'')),30));
  if not found or extensions.crypt(coalesce(p_password,''),v_row.password_hash) <> v_row.password_hash then
    raise exception 'Неверный никнейм или пароль.';
  end if;
  return jsonb_build_object('account_id',v_row.id,'profile',v_row.profile);
end;
$$;

create or replace function public.bal_save_player_profile(p_nickname text,p_password text,p_profile jsonb)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare v_row public.bal_player_accounts%rowtype; v_profile jsonb;
begin
  select * into v_row from public.bal_player_accounts
  where nickname_key = lower(left(trim(coalesce(p_nickname,'')),30));
  if not found or extensions.crypt(coalesce(p_password,''),v_row.password_hash) <> v_row.password_hash then
    raise exception 'Не удалось подтвердить аккаунт для сохранения.';
  end if;
  v_profile := jsonb_set(coalesce(p_profile,'{}'::jsonb),'{nickname}',to_jsonb(v_row.nickname),true);
  update public.bal_player_accounts
  set profile=v_profile, updated_at=now()
  where id=v_row.id;
  return jsonb_build_object('account_id',v_row.id,'profile',v_profile);
end;
$$;

revoke all on function public.bal_register_player(text,text,text,jsonb) from public;
revoke all on function public.bal_login_player(text,text) from public;
revoke all on function public.bal_save_player_profile(text,text,jsonb) from public;
grant execute on function public.bal_register_player(text,text,text,jsonb) to anon, authenticated;
grant execute on function public.bal_login_player(text,text) to anon, authenticated;
grant execute on function public.bal_save_player_profile(text,text,jsonb) to anon, authenticated;

-- Обновляем кэш схемы PostgREST, чтобы RPC-функции стали доступны клиенту.
notify pgrst, 'reload schema';
