-- PENTAFEST'26 — Hardened Supabase Registration Backend Migration
-- Target: P:\Project\HEIST\supabase\migrations\20261213000000_pentafest_registration_backend.sql

create extension if not exists pgcrypto with schema extensions;

-- 1. Canonical Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.events (slug, name)
values
  ('paperspark', 'PapersPark'),
  ('pixel-perfect', 'Pixel Perfect'),
  ('tech-titans', 'Tech Titans'),
  ('innovatex', 'InnovateX'),
  ('treasurebyte', 'TreasureByte')
on conflict (slug) do update set name = excluded.name, updated_at = now();

-- 2. Registrations
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  registration_ref text not null unique check (registration_ref like 'PF27-%'),
  idempotency_key text not null unique check (char_length(btrim(idempotency_key)) between 8 and 128),
  team_name text not null check (char_length(btrim(team_name)) between 2 and 100),
  team_size integer not null check (team_size between 1 and 5),
  status text not null default 'awaiting_payment'
    check (status in ('draft', 'awaiting_payment', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Participants (all 6 required fields)
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  member_index integer not null check (member_index between 0 and 4),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  college text not null check (char_length(btrim(college)) between 2 and 160),
  department text not null check (char_length(btrim(department)) between 2 and 120),
  year_of_study text not null check (year_of_study in ('I Year', 'II Year', 'III Year', 'IV Year', 'PG / Other')),
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  phone text not null check (phone ~ '^(\+?91[-[:space:]]?)?[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint participants_registration_member_unique unique (registration_id, member_index),
  constraint participants_registration_email_unique unique (registration_id, email)
);

-- 4. Registration Events (exactly 3 distinct events enforced via deferred trigger)
create table if not exists public.registration_events (
  registration_id uuid not null references public.registrations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (registration_id, event_id)
);

-- 5. Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  status text not null default 'created'
    check (status in ('created', 'pending', 'failed', 'expired', 'verified', 'refunded')),
  amount_paise integer check (amount_paise is null or amount_paise >= 0),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Payment Proofs (R2 ownership, type, size, upload completion)
create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  object_key text not null unique check (object_key like 'payment-proofs/%'),
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size integer not null check (file_size between 1 and 1048576),
  upload_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. Entry Passes
create table if not exists public.entry_passes (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  payment_id uuid not null unique references public.payments(id) on delete restrict,
  pass_token text not null unique check (pass_token like 'PF27-PASS-%'),
  status text not null default 'issued' check (status in ('issued', 'revoked')),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Rate Limiting
create table if not exists public.registration_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempt_count integer not null default 1,
  primary key (user_id)
);

-- Indexes
create index if not exists participants_registration_idx on public.participants (registration_id, member_index);
create index if not exists registration_events_event_idx on public.registration_events (event_id);
create index if not exists payments_registration_idx on public.payments (registration_id);
create index if not exists payment_proofs_registration_idx on public.payment_proofs (registration_id, created_at desc);
create index if not exists entry_passes_payment_idx on public.entry_passes (payment_id);

-- 9. Deferred Integrity Triggers (exactly 3 events & participant count = team_size)
create or replace function public.enforce_registration_integrity()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_reg_id uuid;
  v_old_reg_id uuid;
  v_team_size integer;
  v_part_count integer;
  v_event_count integer;
begin
  if tg_table_name = 'registrations' then
    v_reg_id := case when tg_op = 'DELETE' then old.id else new.id end;
  elsif tg_table_name in ('participants', 'registration_events') then
    v_reg_id := case when tg_op = 'DELETE' then old.registration_id else new.registration_id end;
    if tg_op = 'UPDATE' and old.registration_id is distinct from new.registration_id then
      v_old_reg_id := old.registration_id;
    end if;
  else
    return null;
  end if;

  for v_reg_id in
    select distinct x from unnest(array[v_reg_id, v_old_reg_id]) as x where x is not null
  loop
    select team_size into v_team_size from public.registrations where id = v_reg_id;
    if v_team_size is not null then
      select count(*) into v_part_count from public.participants where registration_id = v_reg_id;
      if v_part_count <> v_team_size then
        raise exception 'Participant count (%) must equal team_size (%)', v_part_count, v_team_size;
      end if;

      select count(distinct event_id) into v_event_count from public.registration_events where registration_id = v_reg_id;
      if v_event_count <> 3 then
        raise exception 'Exactly 3 distinct events are required (got %)', v_event_count;
      end if;
    end if;
  end loop;

  return null;
end;
$$;

drop trigger if exists trg_reg_integrity_registrations on public.registrations;
create constraint trigger trg_reg_integrity_registrations
  after insert or update of team_size on public.registrations
  deferrable initially deferred
  for each row execute function public.enforce_registration_integrity();

drop trigger if exists trg_reg_integrity_participants on public.participants;
create constraint trigger trg_reg_integrity_participants
  after insert or update or delete on public.participants
  deferrable initially deferred
  for each row execute function public.enforce_registration_integrity();

drop trigger if exists trg_reg_integrity_events on public.registration_events;
create constraint trigger trg_reg_integrity_events
  after insert or update or delete on public.registration_events
  deferrable initially deferred
  for each row execute function public.enforce_registration_integrity();

-- 10. Row Level Security & Least-Privilege Permissions
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.participants enable row level security;
alter table public.registration_events enable row level security;
alter table public.payments enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.entry_passes enable row level security;
alter table public.registration_rate_limits enable row level security;

revoke all on public.events, public.registrations, public.participants, public.registration_events, public.payments, public.payment_proofs, public.entry_passes, public.registration_rate_limits from public, anon, authenticated;

grant select on public.events to anon, authenticated;
grant select on public.registrations, public.participants, public.registration_events, public.payments, public.payment_proofs, public.entry_passes to authenticated;

drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events for select to anon, authenticated using (true);

drop policy if exists reg_owner_select on public.registrations;
create policy reg_owner_select on public.registrations for select to authenticated using (owner_id = auth.uid());

drop policy if exists part_owner_select on public.participants;
create policy part_owner_select on public.participants for select to authenticated
  using (exists (select 1 from public.registrations r where r.id = registration_id and r.owner_id = auth.uid()));

drop policy if exists regev_owner_select on public.registration_events;
create policy regev_owner_select on public.registration_events for select to authenticated
  using (exists (select 1 from public.registrations r where r.id = registration_id and r.owner_id = auth.uid()));

drop policy if exists pay_owner_select on public.payments;
create policy pay_owner_select on public.payments for select to authenticated
  using (exists (select 1 from public.registrations r where r.id = registration_id and r.owner_id = auth.uid()));

drop policy if exists proof_owner_select on public.payment_proofs;
create policy proof_owner_select on public.payment_proofs for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists pass_owner_select on public.entry_passes;
create policy pass_owner_select on public.entry_passes for select to authenticated
  using (exists (select 1 from public.registrations r where r.id = registration_id and r.owner_id = auth.uid()));

-- 10b. Persistent Rate-Limiting RPC (separate committed transaction from Edge Function)
create or replace function public.check_registration_rate_limit(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_attempts integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for rate limiting';
  end if;

  if p_user_id is null then
    raise exception 'User ID required for rate limiting';
  end if;

  insert into public.registration_rate_limits (user_id, window_start, attempt_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do update
    set attempt_count = case
      when registration_rate_limits.window_start < now() - interval '10 minutes' then 1
      else registration_rate_limits.attempt_count + 1
    end,
    window_start = case
      when registration_rate_limits.window_start < now() - interval '10 minutes' then now()
      else registration_rate_limits.window_start
    end
  returning attempt_count into v_attempts;

  return v_attempts <= 5;
end;
$$;

-- 11. SECURITY DEFINER Registration RPC (service_role only, verified owner_id from Edge Function)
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

  select id, registration_ref, status into v_existing
  from public.registrations
  where idempotency_key = p_idempotency_key and owner_id = p_owner_id;

  if found then
    return jsonb_build_object('registration_id', v_existing.id, 'registration_ref', v_existing.registration_ref, 'status', v_existing.status);
  end if;

  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) <> p_team_size then
    raise exception 'Participant array length must equal team_size (%)', p_team_size;
  end if;

  if array_length(p_event_slugs, 1) <> 3 or (
    select count(distinct e.slug) from public.events e where e.slug = any(p_event_slugs)
  ) <> 3 then
    raise exception 'Exactly 3 distinct valid event slugs are required';
  end if;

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

  insert into public.payments (registration_id, status)
  values (v_reg_id, 'created');

  return jsonb_build_object('registration_id', v_reg_id, 'registration_ref', v_reg_ref, 'status', 'awaiting_payment');
end;
$$;

-- 12. Concurrency-Safe Payment Proof Reservation & Attachment (8 GiB budget, max 4 proofs, 1 MiB/proof)
create or replace function public.reserve_payment_proof_upload(
  p_registration_id uuid,
  p_owner_id uuid,
  p_object_key text,
  p_content_type text,
  p_file_size integer
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_proof_count integer;
  v_proof_id uuid;
  v_total_bytes bigint;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for R2 storage reservation';
  end if;

  if p_file_size is null or p_file_size < 1 or p_file_size > 1048576 then
    raise exception 'File size must be between 1 and 1048576 bytes (1 MiB)';
  end if;

  perform pg_advisory_xact_lock(hashtext('r2_global_storage_budget'));
  perform pg_advisory_xact_lock(hashtext(p_registration_id::text));

  -- Clean up expired unverified reservations older than 15 minutes
  delete from public.payment_proofs
  where upload_verified = false and created_at < now() - interval '15 minutes';

  select coalesce(sum(file_size), 0) into v_total_bytes from public.payment_proofs;
  if v_total_bytes + p_file_size > 8589934592 then
    raise exception 'Application-wide 8 GiB storage budget exceeded';
  end if;

  if not exists (select 1 from public.registrations where id = p_registration_id and owner_id = p_owner_id) then
    raise exception 'Registration not found or unauthorized';
  end if;

  if p_object_key not like ('payment-proofs/' || p_owner_id::text || '/%') then
    raise exception 'Invalid R2 object key ownership';
  end if;

  select count(*) into v_proof_count from public.payment_proofs where registration_id = p_registration_id;
  if v_proof_count >= 4 then
    raise exception 'Maximum 4 payment proofs allowed per registration';
  end if;

  insert into public.payment_proofs (registration_id, owner_id, object_key, content_type, file_size, upload_verified)
  values (p_registration_id, p_owner_id, p_object_key, p_content_type, p_file_size, false)
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

create or replace function public.attach_payment_proof(
  p_registration_id uuid,
  p_owner_id uuid,
  p_object_key text,
  p_content_type text,
  p_file_size integer
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_proof_id uuid;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for R2 proof attachment';
  end if;

  if p_file_size is null or p_file_size < 1 or p_file_size > 1048576 then
    raise exception 'File size must be between 1 and 1048576 bytes (1 MiB)';
  end if;

  update public.payment_proofs
  set upload_verified = true, content_type = p_content_type, file_size = p_file_size
  where registration_id = p_registration_id
    and owner_id = p_owner_id
    and object_key = p_object_key
  returning id into v_proof_id;

  if v_proof_id is null then
    raise exception 'No matching storage reservation found for this R2 object';
  end if;

  return v_proof_id;
end;
$$;

-- 13. Atomic Payment Verification (service_role + verified admin UUID)
drop function if exists public.verify_pentafest_payment(uuid, integer, uuid);
create or replace function public.verify_pentafest_payment(
  p_registration_id uuid,
  p_amount_paise integer,
  p_admin_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_payment_id uuid;
  v_pass_token text;
  v_team_size integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Admin/service_role authorization required';
  end if;

  if p_admin_id is null or not exists (
    select 1 from auth.users
    where id = p_admin_id
      and coalesce(raw_app_meta_data->>'role', '') = 'admin'
  ) then
    raise exception 'Verified administrator authorization required';
  end if;

  if p_amount_paise is null then
    raise exception 'Payment amount cannot be null';
  end if;

  select team_size into v_team_size from public.registrations where id = p_registration_id;
  if v_team_size is null then
    raise exception 'Registration not found';
  end if;

  if p_amount_paise <> (v_team_size * 29900) then
    raise exception 'Payment amount (%) does not match expected fee (%)', p_amount_paise, (v_team_size * 29900);
  end if;

  update public.payments
  set status = 'verified', amount_paise = p_amount_paise, verified_by = p_admin_id, verified_at = now(), updated_at = now()
  where registration_id = p_registration_id
  returning id into v_payment_id;

  if v_payment_id is null then
    raise exception 'Payment record not found';
  end if;

  update public.registrations
  set status = 'confirmed', updated_at = now()
  where id = p_registration_id;

  v_pass_token := 'PF27-PASS-' || upper(encode(extensions.gen_random_bytes(16), 'hex'));

  insert into public.entry_passes (registration_id, payment_id, pass_token, status)
  values (p_registration_id, v_payment_id, v_pass_token, 'issued')
  on conflict (registration_id) do update set status = 'issued', updated_at = now()
  returning pass_token into v_pass_token;

  return jsonb_build_object('registration_id', p_registration_id, 'payment_id', v_payment_id, 'pass_token', v_pass_token);
end;
$$;

revoke all on function public.check_registration_rate_limit(uuid) from public, anon, authenticated;
revoke all on function public.create_pentafest_registration(uuid, text, text, integer, text[], jsonb, text) from public, anon, authenticated;
revoke all on function public.reserve_payment_proof_upload(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.attach_payment_proof(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.verify_pentafest_payment(uuid, integer, uuid) from public, anon, authenticated;

grant execute on function public.check_registration_rate_limit(uuid) to service_role;
grant execute on function public.create_pentafest_registration(uuid, text, text, integer, text[], jsonb, text) to service_role;
grant execute on function public.reserve_payment_proof_upload(uuid, uuid, text, text, integer) to service_role;
grant execute on function public.attach_payment_proof(uuid, uuid, text, text, integer) to service_role;
grant execute on function public.verify_pentafest_payment(uuid, integer, uuid) to service_role;
