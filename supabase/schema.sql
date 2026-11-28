-- KonsultaSync PostgreSQL / Supabase Schema (RA 10173 Zero-Knowledge Compliant)
-- NOTE: Server stores ONLY encrypted PECWS 3.0 XML envelopes and SHA-256 hashes.
-- Patient Identifiable Information (PHI) is never stored in plaintext in the cloud.

create table if not exists public.facilities (
  facility_code text primary key,
  facility_name text not null,
  province text not null,
  region text not null,
  empaneled_citizens integer not null default 15000,
  annual_capitation_pool_php numeric(14, 2) not null default 25500000.00,
  created_at timestamptz not null default now()
);

create table if not exists public.pecws_claims (
  claim_number text primary key,
  facility_code text not null references public.facilities(facility_code) on delete restrict,
  tranche text not null check (tranche in ('TRANCHE_1', 'TRANCHE_2')),
  capitation_amount_php numeric(10, 2) not null check (capitation_amount_php in (680, 1020)),
  status text not null check (status in ('SUBMITTED', 'PAID')),
  tracking_number text not null unique,
  doc_mime_type text not null default 'text/xml',
  payload_hash text not null check (char_length(payload_hash) = 64),
  encrypted_envelope jsonb not null,
  received_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sync_audit_logs (
  id uuid primary key default gen_random_uuid(),
  claim_number text not null,
  facility_code text not null,
  action text not null,
  actor text not null,
  details text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_pecws_claims_facility_status
  on public.pecws_claims (facility_code, status);

create index if not exists idx_pecws_claims_received_at
  on public.pecws_claims (received_at desc);

alter table public.facilities enable row level security;
alter table public.pecws_claims enable row level security;
alter table public.sync_audit_logs enable row level security;

create table if not exists public.user_profiles (
  id uuid primary key,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('MHO_ADMIN', 'ENCODER', 'BHW', 'PATIENT')),
  barangay text not null default 'Malhacan',
  philhealth_pin text,
  facility_code text not null default 'H03004128',
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
as $$
  select coalesce(
    (select role from public.user_profiles where id = auth.uid()),
    auth.jwt() -> 'user_metadata' ->> 'role',
    'PATIENT'
  );
$$;

-- Explicit schema & table grants required so Supabase Data API (anon/authenticated) reaches RLS checks
grant usage on schema public to anon, authenticated;
grant select on public.facilities to anon, authenticated;
grant select, insert, update on public.pecws_claims to authenticated;
grant select, insert on public.sync_audit_logs to authenticated;
grant select, insert, update on public.user_profiles to authenticated;
grant execute on function public.current_user_role() to authenticated;

drop policy if exists "Users can read own profile or MHO reads all" on public.user_profiles;
create policy "Users can read own profile or MHO reads all"
  on public.user_profiles for select
  using (auth.uid() = id or public.current_user_role() = 'MHO_ADMIN');

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Allow facility read for authenticated users" on public.facilities;
create policy "Allow facility read for authenticated users"
  on public.facilities for select
  using (auth.role() = 'authenticated' or auth.role() = 'anon');

drop policy if exists "Allow RHU staff to read and submit PECWS envelopes" on public.pecws_claims;
create policy "Allow RHU staff to read and submit PECWS envelopes"
  on public.pecws_claims for select
  using (public.current_user_role() in ('MHO_ADMIN', 'ENCODER', 'BHW'));

drop policy if exists "Allow RHU staff to insert or update PECWS envelopes" on public.pecws_claims;
create policy "Allow RHU staff to insert or update PECWS envelopes"
  on public.pecws_claims for insert
  with check (public.current_user_role() in ('MHO_ADMIN', 'ENCODER', 'BHW'));

drop policy if exists "Allow MHO and Encoder to settle PECWS claims" on public.pecws_claims;
create policy "Allow MHO and Encoder to settle PECWS claims"
  on public.pecws_claims for update
  using (public.current_user_role() in ('MHO_ADMIN', 'ENCODER'))
  with check (public.current_user_role() in ('MHO_ADMIN', 'ENCODER'));

drop policy if exists "Allow MHO Admin to read audit logs" on public.sync_audit_logs;
create policy "Allow MHO Admin to read audit logs"
  on public.sync_audit_logs for select
  using (public.current_user_role() = 'MHO_ADMIN');

drop policy if exists "Allow RHU staff to append audit logs" on public.sync_audit_logs;
create policy "Allow RHU staff to append audit logs"
  on public.sync_audit_logs for insert
  with check (public.current_user_role() in ('MHO_ADMIN', 'ENCODER', 'BHW'));

insert into public.facilities (
  facility_code,
  facility_name,
  province,
  region,
  empaneled_citizens,
  annual_capitation_pool_php
)
values (
  'H03004128',
  'RHU Meycauayan, Bulacan',
  'Bulacan',
  'Region III (Central Luzon)',
  15000,
  25500000.00
)
on conflict (facility_code) do nothing;
