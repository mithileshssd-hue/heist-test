-- PENTAFEST'27 — Permanent Per-Participant IDs (PF27-XXXXXX)
-- Generates a unique, permanent, readable Participant ID per team member at creation,
-- backfills existing participants, and returns participant IDs on registration & retry.

create sequence if not exists public.participant_id_seq
  start with 1001
  increment by 1
  no minvalue
  no maxvalue
  cache 1;

create or replace function public.generate_participant_code()
returns text
language sql
volatile
as $$
  select 'PF27-' || lpad(v_num::text, greatest(6, length(v_num::text)), '0')
  from nextval('public.participant_id_seq') as v_num;
$$;

alter table public.participants
  add column if not exists participant_code text;

-- Backfill existing participants deterministically
with ordered as (
  select id
  from public.participants
  where participant_code is null
  order by created_at asc, member_index asc, id asc
)
update public.participants p
set participant_code = public.generate_participant_code()
from ordered o
where p.id = o.id;
set constraints all immediate;

alter table public.participants
  alter column participant_code set default public.generate_participant_code(),
  alter column participant_code set not null;

create unique index if not exists participants_participant_code_key
  on public.participants (participant_code);

-- Update create_pentafest_registration to return participant IDs on creation & idempotent retry
create or replace function public.create_pentafest_registration(
  p_owner_id uuid,
  p_idempotency_key text,
  p_team_name text,
  p_team_size integer,
  p_event_slugs text[],
  p_participants jsonb,
  p_captcha_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_reg_id uuid;
  v_reg_ref text;
  v_existing record;
  v_expected_paise integer;
  v_participants_json jsonb;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for registration';
  end if;

  if p_owner_id is null then
    raise exception 'Authenticated owner_id required';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));

  select r.id, r.registration_ref, r.status, r.team_size, p.id as payment_id, p.amount_paise, p.status as payment_status
  into v_existing
  from public.registrations r
  left join public.payments p on p.registration_id = r.id
  where r.idempotency_key = p_idempotency_key and r.owner_id = p_owner_id;

  if found then
    if v_existing.payment_id is null or v_existing.amount_paise is null then
      raise exception 'Persisted payment record or amount_paise is missing for registration %', v_existing.registration_ref;
    end if;

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', pt.id,
          'member_index', pt.member_index,
          'full_name', pt.full_name,
          'participant_code', pt.participant_code
        )
        order by pt.member_index asc
      ),
      '[]'::jsonb
    )
    into v_participants_json
    from public.participants pt
    where pt.registration_id = v_existing.id;

    return jsonb_build_object(
      'registration_id', v_existing.id,
      'registration_ref', v_existing.registration_ref,
      'status', v_existing.status,
      'team_size', v_existing.team_size,
      'amount_paise', v_existing.amount_paise,
      'payment_status', v_existing.payment_status,
      'participants', v_participants_json
    );
  end if;

  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) <> p_team_size then
    raise exception 'Participant array length must equal team_size (%)', p_team_size;
  end if;

  if array_length(p_event_slugs, 1) <> 3 or (
    select count(distinct e.slug) from public.events e where e.slug = any(p_event_slugs)
  ) <> 3 then
    raise exception 'Exactly 3 distinct valid event slugs are required';
  end if;

  v_expected_paise := p_team_size * 29900;
  v_reg_ref := 'PF27-' || upper(encode(extensions.gen_random_bytes(4), 'hex'));

  insert into public.registrations (owner_id, registration_ref, idempotency_key, team_name, team_size, status)
  values (p_owner_id, v_reg_ref, p_idempotency_key, btrim(p_team_name), p_team_size, 'awaiting_payment')
  returning id into v_reg_id;

  insert into public.registration_events (registration_id, event_id)
  select v_reg_id, e.id
  from public.events e
  where e.slug = any(p_event_slugs);

  insert into public.participants (
    registration_id, member_index, full_name, college, department, year_of_study, email, phone
  )
  select
    v_reg_id,
    (p.member_ordinality - 1)::integer,
    p.member->>'full_name',
    p.member->>'college',
    p.member->>'department',
    p.member->>'year_of_study',
    lower(btrim(p.member->>'email')),
    btrim(p.member->>'phone')
  from jsonb_array_elements(p_participants)
  with ordinality as p(member, member_ordinality);

  insert into public.payments (registration_id, status, amount_paise)
  values (v_reg_id, 'created', v_expected_paise);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', pt.id,
        'member_index', pt.member_index,
        'full_name', pt.full_name,
        'participant_code', pt.participant_code
      )
      order by pt.member_index asc
    ),
    '[]'::jsonb
  )
  into v_participants_json
  from public.participants pt
  where pt.registration_id = v_reg_id;

  return jsonb_build_object(
    'registration_id', v_reg_id,
    'registration_ref', v_reg_ref,
    'status', 'awaiting_payment',
    'team_size', p_team_size,
    'amount_paise', v_expected_paise,
    'payment_status', 'created',
    'participants', v_participants_json
  );
end;
$$;

revoke all on function public.create_pentafest_registration(uuid, text, text, integer, text[], jsonb, text) from public, anon, authenticated;
grant execute on function public.create_pentafest_registration(uuid, text, text, integer, text[], jsonb, text) to service_role;
