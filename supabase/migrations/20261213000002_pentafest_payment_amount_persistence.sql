-- PENTAFEST'27 — Authoritative Payment Amount Persistence at Registration Creation
-- Target: P:\Project\HEIST\supabase\migrations\20261213000002_pentafest_payment_amount_persistence.sql

-- 1. Safely backfill missing amount_paise for existing unpaid registrations
update public.payments p
set amount_paise = r.team_size * 29900,
    updated_at = now()
from public.registrations r
where p.registration_id = r.id
  and p.amount_paise is null
  and p.status <> 'verified';

-- 2. Update create_pentafest_registration to persist and return authoritative amount_paise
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
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for registration';
  end if;

  if p_owner_id is null then
    raise exception 'Authenticated owner_id required';
  end if;

  if p_captcha_token is null then
    raise exception 'Server-side CAPTCHA verification required';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));

  select r.id, r.registration_ref, r.status, r.team_size, p.amount_paise, p.status as payment_status
  into v_existing
  from public.registrations r
  left join public.payments p on p.registration_id = r.id
  where r.idempotency_key = p_idempotency_key and r.owner_id = p_owner_id;

  if found then
    return jsonb_build_object(
      'registration_id', v_existing.id,
      'registration_ref', v_existing.registration_ref,
      'status', v_existing.status,
      'team_size', v_existing.team_size,
      'amount_paise', coalesce(v_existing.amount_paise, v_existing.team_size * 29900),
      'payment_status', coalesce(v_existing.payment_status, 'created')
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

  return jsonb_build_object(
    'registration_id', v_reg_id,
    'registration_ref', v_reg_ref,
    'status', 'awaiting_payment',
    'team_size', p_team_size,
    'amount_paise', v_expected_paise,
    'payment_status', 'created'
  );
end;
$$;
