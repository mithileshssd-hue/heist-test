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
  if v_proof_count >= 1 then
    raise exception 'Only one payment screenshot is allowed per registration';
  end if;

  insert into public.payment_proofs (registration_id, owner_id, object_key, content_type, file_size, upload_verified)
  values (p_registration_id, p_owner_id, p_object_key, p_content_type, p_file_size, false)
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

revoke all on function public.reserve_payment_proof_upload(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_payment_proof_upload(uuid, uuid, text, text, integer) to service_role;
