-- Ballomania: роли, ручной цвет ника и внутриигровая почта.
-- Выполнить один раз в Supabase -> SQL Editor после создания аккаунтов.

create table if not exists public.bal_player_access (
  account_id uuid primary key references public.bal_player_accounts(id) on delete cascade,
  role text not null default 'player' check (role in ('player','admin')),
  nickname_color text not null default '#f0e4c5'
    check (nickname_color ~ '^#[0-9A-Fa-f]{6}$'),
  updated_at timestamptz not null default now()
);
alter table public.bal_player_access enable row level security;
revoke all on public.bal_player_access from anon, authenticated;

create table if not exists public.bal_player_mail (
  id bigint generated always as identity primary key,
  sender_id uuid references public.bal_player_accounts(id) on delete set null,
  recipient_id uuid not null references public.bal_player_accounts(id) on delete cascade,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists bal_player_mail_recipient_created_idx
  on public.bal_player_mail(recipient_id, created_at desc);
alter table public.bal_player_mail enable row level security;
revoke all on public.bal_player_mail from anon, authenticated;

-- Назначаем владельца проекта администратором по игровому нику.
do $$
declare v_id uuid;
begin
  select id into v_id
  from public.bal_player_accounts
  where nickname_key = lower('Xxx_CucumBer_xxX')
  limit 1;
  if v_id is null then
    raise exception 'Аккаунт Xxx_CucumBer_xxX не найден. Сначала войди в игру под этим ником и повтори SQL.';
  end if;
  insert into public.bal_player_access(account_id, role, nickname_color)
  values(v_id, 'admin', '#ffd84d')
  on conflict (account_id) do update
    set role='admin', nickname_color='#ffd84d', updated_at=now();
end $$;

create or replace function public.bal_get_player_access_v1(p_session_token text)
returns jsonb language plpgsql security definer
set search_path=public,extensions
as $
declare
  v_id uuid;
  v_role text;
  v_color text;
  v_nickname_key text;
begin
  if length(coalesce(p_session_token,'')) <> 64 then raise exception 'SESSION_EXPIRED'; end if;
  select account_id into v_id
  from public.bal_player_sessions
  where token_hash=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex')
    and expires_at>now();
  if v_id is null then raise exception 'SESSION_EXPIRED'; end if;

  select nickname_key into v_nickname_key
  from public.bal_player_accounts where id=v_id;

  -- Повторно подтверждаем роль владельца по его игровому аккаунту,
  -- чтобы цвет ника и административная кнопка не зависели от старой записи роли.
  if lower(coalesce(v_nickname_key,''))=lower('Xxx_CucumBer_xxX') then
    insert into public.bal_player_access(account_id,role,nickname_color)
    values(v_id,'admin','#ffd84d')
    on conflict(account_id) do update
      set role='admin',nickname_color='#ffd84d',updated_at=now();
  end if;

  select role,nickname_color into v_role,v_color
  from public.bal_player_access where account_id=v_id;
  return jsonb_build_object(
    'role',coalesce(v_role,'player'),
    'nickname_color',coalesce(v_color,'#f0e4c5')
  );
end $;

create or replace function public.bal_mail_list_v1(p_session_token text)
returns jsonb language plpgsql security definer
set search_path=public,extensions
as $$
declare v_id uuid; v_result jsonb;
begin
  if length(coalesce(p_session_token,'')) <> 64 then raise exception 'SESSION_EXPIRED'; end if;
  select account_id into v_id from public.bal_player_sessions
  where token_hash=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex')
    and expires_at>now();
  if v_id is null then raise exception 'SESSION_EXPIRED'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',m.id,'subject',m.subject,'body',m.body,'created_at',m.created_at,
    'read_at',m.read_at,'sender_nickname',coalesce(a.nickname,'Система')
  ) order by m.created_at desc),'[]'::jsonb)
  into v_result
  from public.bal_player_mail m
  left join public.bal_player_accounts a on a.id=m.sender_id
  where m.recipient_id=v_id;
  return v_result;
end $$;

create or replace function public.bal_mail_recipients_v1(p_session_token text)
returns jsonb language plpgsql security definer
set search_path=public,extensions
as $$
declare v_id uuid; v_result jsonb;
begin
  if length(coalesce(p_session_token,'')) <> 64 then raise exception 'SESSION_EXPIRED'; end if;
  select account_id into v_id from public.bal_player_sessions
  where token_hash=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex')
    and expires_at>now();
  if v_id is null then raise exception 'SESSION_EXPIRED'; end if;
  if not exists(select 1 from public.bal_player_access where account_id=v_id and role='admin') then
    raise exception 'ADMIN_REQUIRED';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('nickname',nickname) order by nickname),'[]'::jsonb)
  into v_result from public.bal_player_accounts where id<>v_id;
  return v_result;
end $$;

create or replace function public.bal_mail_send_v1(
  p_session_token text, p_recipient_nickname text, p_subject text, p_body text
) returns jsonb language plpgsql security definer
set search_path=public,extensions
as $$
declare v_id uuid; v_target uuid; v_subject text:=left(trim(coalesce(p_subject,'')),120);
        v_body text:=left(trim(coalesce(p_body,'')),5000); v_count integer:=0;
begin
  if length(coalesce(p_session_token,'')) <> 64 then raise exception 'SESSION_EXPIRED'; end if;
  select account_id into v_id from public.bal_player_sessions
  where token_hash=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex')
    and expires_at>now();
  if v_id is null then raise exception 'SESSION_EXPIRED'; end if;
  if not exists(select 1 from public.bal_player_access where account_id=v_id and role='admin') then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if v_subject='' or v_body='' then raise exception 'Заполни тему и текст письма.'; end if;
  if nullif(trim(coalesce(p_recipient_nickname,'')),'') is null then
    insert into public.bal_player_mail(sender_id,recipient_id,subject,body)
    select v_id,id,v_subject,v_body from public.bal_player_accounts;
    get diagnostics v_count=row_count;
  else
    select id into v_target from public.bal_player_accounts
    where nickname_key=lower(left(trim(p_recipient_nickname),30));
    if v_target is null then raise exception 'Игрок с таким никнеймом не найден.'; end if;
    insert into public.bal_player_mail(sender_id,recipient_id,subject,body)
    values(v_id,v_target,v_subject,v_body);
    v_count:=1;
  end if;
  return jsonb_build_object('sent',v_count);
end $$;

create or replace function public.bal_mail_mark_read_v1(p_session_token text,p_mail_id bigint)
returns boolean language plpgsql security definer
set search_path=public,extensions
as $$
declare v_id uuid; v_count integer;
begin
  if length(coalesce(p_session_token,'')) <> 64 then raise exception 'SESSION_EXPIRED'; end if;
  select account_id into v_id from public.bal_player_sessions
  where token_hash=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex')
    and expires_at>now();
  if v_id is null then raise exception 'SESSION_EXPIRED'; end if;
  update public.bal_player_mail set read_at=coalesce(read_at,now())
  where id=p_mail_id and recipient_id=v_id;
  get diagnostics v_count=row_count;
  return v_count>0;
end $$;

revoke all on function public.bal_get_player_access_v1(text) from public;
revoke all on function public.bal_mail_list_v1(text) from public;
revoke all on function public.bal_mail_recipients_v1(text) from public;
revoke all on function public.bal_mail_send_v1(text,text,text,text) from public;
revoke all on function public.bal_mail_mark_read_v1(text,bigint) from public;
grant execute on function public.bal_get_player_access_v1(text) to anon,authenticated;
grant execute on function public.bal_mail_list_v1(text) to anon,authenticated;
grant execute on function public.bal_mail_recipients_v1(text) to anon,authenticated;
grant execute on function public.bal_mail_send_v1(text,text,text,text) to anon,authenticated;
grant execute on function public.bal_mail_mark_read_v1(text,bigint) to anon,authenticated;

notify pgrst,'reload schema';

-- РУЧНОЕ УПРАВЛЕНИЕ ЦВЕТОМ НИКА:
-- Администратор: #FFD84D; нарушитель: #E53935; обычный игрок: #F0E4C5.
-- Пример: UPDATE public.bal_player_access a
-- SET nickname_color='#E53935', updated_at=now()
-- FROM public.bal_player_accounts p
-- WHERE a.account_id=p.id AND p.nickname_key=lower('НикИгрока');
--
-- Снять красную отметку:
-- UPDATE public.bal_player_access a
-- SET nickname_color='#F0E4C5', updated_at=now()
-- FROM public.bal_player_accounts p
-- WHERE a.account_id=p.id AND p.nickname_key=lower('НикИгрока');
