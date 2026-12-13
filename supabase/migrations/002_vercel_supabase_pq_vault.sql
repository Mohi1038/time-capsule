-- Time Capsule — Vercel Serverless + Supabase Post-Quantum Vault Migration
-- Stores encrypted & ML-DSA-65 signed database envelopes in Postgres and encrypted media in private Storage.
-- All tables lock out anon/authenticated Data API roles; only server-side service_role routes access them.

create table if not exists public.tc_vault_state (
  id text primary key,
  version bigint not null default 1,
  ciphertext_envelope jsonb not null,
  pq_signature jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.tc_vault_state enable row level security;
revoke all on table public.tc_vault_state from anon, authenticated;

create table if not exists public.tc_rate_limits (
  key text primary key,
  count integer not null default 1,
  reset_at timestamptz not null
);

alter table public.tc_rate_limits enable row level security;
revoke all on table public.tc_rate_limits from anon, authenticated;

-- Private post-quantum media storage bucket (`TCPQ1` encrypted blobs)
insert into storage.buckets (id, name, public, file_size_limit)
values ('tc-vault', 'tc-vault', false, 26214400)
on conflict (id) do update
  set public = false,
      file_size_limit = 26214400;
