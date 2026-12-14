-- PENTAFEST'27 — Entry Pass Check-In & Rejection Audit Columns
-- Target: P:\Project\HEIST\supabase\migrations\20261213000003_pentafest_checkin_and_rejection.sql

alter table public.entry_passes
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by uuid references auth.users(id);

alter table public.payments
  add column if not exists rejection_reason text;
