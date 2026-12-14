create table public.member_portal_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  expires_at timestamptz not null
);

create table public.member_portal_login_attempts (
  attempt_key text primary key,
  window_start timestamptz not null,
  attempts integer not null
);

alter table public.member_portal_sessions enable row level security;
alter table public.member_portal_login_attempts enable row level security;
revoke all on public.member_portal_sessions, public.member_portal_login_attempts from public, anon, authenticated;

create function public.login_pentafest_member(p_member_code text, p_mobile text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session uuid := (auth.jwt()->>'session_id')::uuid;
  v_code text := upper(trim(p_member_code));
  v_digits text := regexp_replace(coalesce(p_mobile, ''), '[[:space:]()-]', '', 'g');
  v_member public.participants%rowtype;
  v_key text;
  v_attempts integer;
begin
  if v_user is null or v_session is null or auth.jwt()->>'is_anonymous' is distinct from 'true' then
    return false;
  end if;
  if v_code is null or v_code !~ '^PF27-[0-9]{6,19}$' or v_digits !~ '^(\+?91)?[6-9][0-9]{9}$' then
    return false;
  end if;

  foreach v_key in array array['user:' || v_user::text, 'member:' || v_code] loop
    if v_key like 'member:%' then
      select p.* into v_member from public.participants p where p.participant_code = v_code;
      if not found then return false; end if;
    end if;
    insert into public.member_portal_login_attempts as a (attempt_key, window_start, attempts)
    values (v_key, now(), 1)
    on conflict (attempt_key) do update set
      attempts = case when a.window_start <= now() - interval '15 minutes' then 1 else least(a.attempts + 1, 11) end,
      window_start = case when a.window_start <= now() - interval '15 minutes' then now() else a.window_start end
    returning attempts into v_attempts;
    if v_attempts > 10 then return false; end if;
  end loop;

  if right(regexp_replace(v_member.phone, '[^0-9]', '', 'g'), 10) <> right(v_digits, 10) then
    return false;
  end if;

  insert into public.member_portal_sessions (session_id, user_id, participant_id, expires_at)
  values (v_session, v_user, v_member.id, now() + interval '8 hours')
  on conflict (session_id) do update set
    user_id = excluded.user_id, participant_id = excluded.participant_id, expires_at = excluded.expires_at;
  return true;
end;
$$;

create function public.get_pentafest_member_portal()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'memberId', pt.participant_code,
    'fullName', pt.full_name,
    'teamId', r.registration_ref,
    'teamName', r.team_name,
    'paymentStatus', coalesce(p.status, 'created')
  )
  from public.member_portal_sessions s
  join public.participants pt on pt.id = s.participant_id
  join public.registrations r on r.id = pt.registration_id
  left join public.payments p on p.registration_id = r.id
  where s.session_id = (auth.jwt()->>'session_id')::uuid
    and s.user_id = auth.uid()
    and s.expires_at > now()
    and auth.jwt()->>'is_anonymous' = 'true';
$$;

create function public.logout_pentafest_member()
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  delete from public.member_portal_sessions
  where session_id = (auth.jwt()->>'session_id')::uuid and user_id = auth.uid();
$$;

revoke all on function public.login_pentafest_member(text, text), public.get_pentafest_member_portal(), public.logout_pentafest_member() from public, anon, authenticated;
grant execute on function public.login_pentafest_member(text, text), public.get_pentafest_member_portal(), public.logout_pentafest_member() to authenticated;
