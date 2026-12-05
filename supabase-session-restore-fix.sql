-- Точечная замена только функции восстановления игровой сессии v2.
-- Не удаляет и не изменяет аккаунты, профили или существующие токены.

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
$bal_restore_player_v2$;

grant execute on function public.bal_restore_player_v2(text) to anon, authenticated;
notify pgrst, 'reload schema';

select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_arguments(p.oid) as arguments,
  pg_get_function_result(p.oid) as result_type
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'bal_restore_player_v2';
