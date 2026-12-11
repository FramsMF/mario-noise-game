-- Ballomania: авторизация по email + регистрация с выбором персонажа и согласием с правилами.
-- Запустить один раз в Supabase -> SQL Editor.
create extension if not exists pgcrypto;

create or replace function public.bal_register_player_v3(
  p_email text,
  p_nickname text,
  p_password text,
  p_school_grade integer,
  p_rules_accepted boolean,
  p_profile jsonb
) returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $fn$
declare
  v_email text:=lower(trim(coalesce(p_email,'')));
  v_nickname text:=left(trim(coalesce(p_nickname,'')),30);
  v_id uuid;
  v_profile jsonb:=coalesce(p_profile,'{}'::jsonb);
  v_token text;
  v_expires timestamptz:=now()+interval '24 hours';
begin
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Введи корректный адрес электронной почты.'; end if;
  if length(v_nickname)<3 then raise exception 'Никнейм должен содержать минимум 3 символа.'; end if;
  if length(coalesce(p_password,''))<8 then raise exception 'Пароль должен содержать минимум 8 символов.'; end if;
  if p_school_grade not in (7,8,9) then raise exception 'Выбери школьный класс: 7, 8 или 9.'; end if;
  if coalesce(p_rules_accepted,false) is not true then raise exception 'Для регистрации необходимо принять правила игры.'; end if;
  if exists(select 1 from public.bal_player_accounts where lower(email)=v_email) then
    raise exception 'Аккаунт с такой электронной почтой уже существует.';
  end if;
  insert into public.bal_player_accounts(nickname,nickname_key,password_hash,email,profile)
  values(v_nickname,lower(v_nickname),crypt(p_password,gen_salt('bf',12)),v_email,
    jsonb_set(jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true),'{schoolGrade}',to_jsonb(p_school_grade),true))
  returning id into v_id;
  v_profile:=jsonb_set(jsonb_set(v_profile,'{nickname}',to_jsonb(v_nickname),true),'{schoolGrade}',to_jsonb(p_school_grade),true);
  v_token:=encode(gen_random_bytes(32),'hex');
  delete from public.bal_player_sessions where expires_at<=now();
  insert into public.bal_player_sessions(account_id,token_hash,expires_at)
  values(v_id,encode(digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),v_expires);
  return jsonb_build_object('account_id',v_id,'profile',v_profile,'session_token',v_token,'expires_at',v_expires);
exception when unique_violation then
  raise exception 'Этот никнейм уже занят. Выбери другой.';
end;
$fn$;

create or replace function public.bal_login_player_v3(
  p_email text,
  p_password text
) returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $fn$
declare
  v_email text:=lower(trim(coalesce(p_email,'')));
  v_row public.bal_player_accounts%rowtype;
  v_token text;
  v_expires timestamptz:=now()+interval '24 hours';
  v_matches integer;
begin
  select count(*) into v_matches from public.bal_player_accounts where lower(email)=v_email;
  if v_matches=0 then raise exception 'Аккаунт с такой почтой не найден.'; end if;
  if v_matches>1 then raise exception 'Для этой почты найдено несколько аккаунтов. Обратись к администрации.'; end if;
  select * into v_row from public.bal_player_accounts where lower(email)=v_email limit 1;
  if crypt(coalesce(p_password,''),v_row.password_hash)<>v_row.password_hash then
    raise exception 'Неверная почта или пароль.';
  end if;
  v_token:=encode(gen_random_bytes(32),'hex');
  delete from public.bal_player_sessions where expires_at<=now();
  insert into public.bal_player_sessions(account_id,token_hash,expires_at)
  values(v_row.id,encode(digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),v_expires);
  return jsonb_build_object('account_id',v_row.id,'profile',v_row.profile,'session_token',v_token,'expires_at',v_expires);
end;
$fn$;

revoke all on function public.bal_register_player_v3(text,text,text,integer,boolean,jsonb) from public;
revoke all on function public.bal_login_player_v3(text,text) from public;
grant execute on function public.bal_register_player_v3(text,text,text,integer,boolean,jsonb) to anon,authenticated;
grant execute on function public.bal_login_player_v3(text,text) to anon,authenticated;
notify pgrst,'reload schema';
