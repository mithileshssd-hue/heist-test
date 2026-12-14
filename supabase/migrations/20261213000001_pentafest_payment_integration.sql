-- PENTAFEST'27 — Incremental Payment Integration Migration
-- Target: P:\Project\HEIST\supabase\migrations\20261213000001_pentafest_payment_integration.sql

-- 1. Add normalized UTR column and unique constraint to public.payments
alter table public.payments
  add column if not exists utr text;

create unique index if not exists payments_utr_unique_idx
  on public.payments (utr)
  where utr is not null;

-- 1b. Dedicated Payment Rate-Limiting Table & RPC (Error B)
create table if not exists public.payment_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempt_count integer not null default 1,
  primary key (user_id)
);

alter table public.payment_rate_limits enable row level security;
revoke all on public.payment_rate_limits from public, anon, authenticated;

create or replace function public.check_payment_rate_limit(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_attempts integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for payment rate limiting';
  end if;
  if p_user_id is null then
    raise exception 'User ID required for payment rate limiting';
  end if;

  insert into public.payment_rate_limits (user_id, window_start, attempt_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do update
    set attempt_count = case
      when payment_rate_limits.window_start < now() - interval '10 minutes' then 1
      else payment_rate_limits.attempt_count + 1
    end,
    window_start = case
      when payment_rate_limits.window_start < now() - interval '10 minutes' then now()
      else payment_rate_limits.window_start
    end
  returning attempt_count into v_attempts;

  return v_attempts <= 10;
end;
$$;

revoke all on function public.check_payment_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.check_payment_rate_limit(uuid) to service_role;

-- 2. Service-Role Payment Submission RPC (Error A: 3-arg signature with p_owner_id)
drop function if exists public.submit_pentafest_payment(uuid, text);

create or replace function public.submit_pentafest_payment(
  p_registration_id uuid,
  p_owner_id uuid,
  p_utr text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_utr text := upper(btrim(coalesce(p_utr, '')));
  v_team_size integer;
  v_reg_status text;
  v_expected_paise integer;
  v_payment record;
  v_verified_proofs integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted backend service_role required for payment submission';
  end if;

  if p_owner_id is null then
    raise exception 'Authenticated owner_id required';
  end if;

  if char_length(v_utr) < 6 or char_length(v_utr) > 64 then
    raise exception 'A valid UPI Transaction ID / UTR (6-64 characters) is required';
  end if;

  select team_size, status into v_team_size, v_reg_status
  from public.registrations
  where id = p_registration_id and owner_id = p_owner_id
  for update;

  if v_team_size is null then
    raise exception 'Registration not found or unauthorized';
  end if;

  if v_reg_status = 'cancelled' then
    raise exception 'Cannot submit payment for a cancelled registration';
  end if;

  select count(*) into v_verified_proofs
  from public.payment_proofs
  where registration_id = p_registration_id
    and owner_id = p_owner_id
    and upload_verified = true;

  if v_verified_proofs < 1 then
    raise exception 'At least one verified payment screenshot is required before submission';
  end if;

  v_expected_paise := v_team_size * 29900;

  select id, status, utr into v_payment
  from public.payments
  where registration_id = p_registration_id
  for update;

  if v_payment.id is null then
    raise exception 'Payment record not found';
  end if;

  if v_payment.status in ('verified', 'refunded') then
    raise exception 'Payment is already % and cannot be modified', v_payment.status;
  end if;

  if v_payment.status = 'pending' then
    if v_payment.utr = v_utr then
      return jsonb_build_object(
        'payment_id', v_payment.id,
        'status', 'pending',
        'utr', v_utr,
        'amount_paise', v_expected_paise
      );
    end if;
    raise exception 'Cannot modify UTR while payment verification is pending';
  end if;

  if v_payment.status not in ('created', 'failed', 'expired') then
    raise exception 'Invalid payment state transition from %', v_payment.status;
  end if;

  begin
    update public.payments
    set
      utr = v_utr,
      amount_paise = v_expected_paise,
      status = 'pending',
      updated_at = now()
    where id = v_payment.id;
  exception
    when unique_violation then
      raise exception 'This UTR has already been submitted for another registration';
  end;

  return jsonb_build_object(
    'payment_id', v_payment.id,
    'status', 'pending',
    'utr', v_utr,
    'amount_paise', v_expected_paise
  );
end;
$$;

revoke all on function public.submit_pentafest_payment(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.submit_pentafest_payment(uuid, uuid, text) to service_role;

-- 3. Hardened Admin Payment Verification RPC with Bank UTR Reconciliation (Task 2)
drop function if exists public.verify_pentafest_payment(uuid, integer, uuid);

create or replace function public.verify_pentafest_payment(
  p_registration_id uuid,
  p_amount_paise integer,
  p_admin_id uuid,
  p_bank_utr text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_payment record;
  v_pass record;
  v_pass_token text;
  v_team_size integer;
  v_reg_status text;
  v_verified_proofs integer;
  v_bank_utr text := upper(btrim(coalesce(p_bank_utr, '')));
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

  if char_length(v_bank_utr) < 6 then
    raise exception 'Bank-confirmed transaction reference (UTR) is required';
  end if;

  select team_size, status into v_team_size, v_reg_status
  from public.registrations
  where id = p_registration_id
  for update;

  if v_team_size is null then
    raise exception 'Registration not found';
  end if;

  if v_reg_status = 'cancelled' then
    raise exception 'Cannot verify payment for a cancelled registration';
  end if;

  if p_amount_paise <> (v_team_size * 29900) then
    raise exception 'Payment amount (%) does not match expected fee (%)', p_amount_paise, (v_team_size * 29900);
  end if;

  select id, status, utr into v_payment
  from public.payments
  where registration_id = p_registration_id
  for update;

  if v_payment.id is null then
    raise exception 'Payment record not found';
  end if;

  -- Idempotent return if already verified (preserve original audit details & never reissue revoked pass)
  if v_payment.status = 'verified' then
    if v_payment.utr is distinct from v_bank_utr then
      raise exception 'Bank UTR (%) does not match verified payment UTR (%)', v_bank_utr, v_payment.utr;
    end if;

    select pass_token, status into v_pass
    from public.entry_passes
    where registration_id = p_registration_id;

    return jsonb_build_object(
      'registration_id', p_registration_id,
      'payment_id', v_payment.id,
      'pass_token', v_pass.pass_token,
      'pass_status', v_pass.status
    );
  end if;

  if v_payment.status <> 'pending' or v_payment.utr is null then
    raise exception 'Payment must be in pending status with a submitted UTR before verification';
  end if;

  if v_payment.utr <> v_bank_utr then
    raise exception 'Bank-confirmed UTR (%) does not match submitted UTR (%)', v_bank_utr, v_payment.utr;
  end if;

  select count(*) into v_verified_proofs
  from public.payment_proofs
  where registration_id = p_registration_id and upload_verified = true;

  if v_verified_proofs < 1 then
    raise exception 'At least one verified payment screenshot is required';
  end if;

  update public.payments
  set status = 'verified', amount_paise = p_amount_paise, verified_by = p_admin_id, verified_at = now(), updated_at = now()
  where id = v_payment.id;

  update public.registrations
  set status = 'confirmed', updated_at = now()
  where id = p_registration_id;

  v_pass_token := 'PF27-PASS-' || upper(encode(extensions.gen_random_bytes(16), 'hex'));

  insert into public.entry_passes (registration_id, payment_id, pass_token, status)
  values (p_registration_id, v_payment.id, v_pass_token, 'issued')
  on conflict (registration_id) do nothing
  returning pass_token into v_pass_token;

  if v_pass_token is null then
    select pass_token into v_pass_token from public.entry_passes where registration_id = p_registration_id;
  end if;

  return jsonb_build_object('registration_id', p_registration_id, 'payment_id', v_payment.id, 'pass_token', v_pass_token);
end;
$$;

revoke all on function public.verify_pentafest_payment(uuid, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.verify_pentafest_payment(uuid, integer, uuid, text) to service_role;

-- 4. Safe Storage Accounting: do not release DB reservations without R2 object deletion (Task 4)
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
