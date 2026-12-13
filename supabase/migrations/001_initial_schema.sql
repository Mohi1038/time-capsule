-- Time Capsule — Production PostgreSQL + RLS + Private Storage Migration
-- Run against your Supabase project when deploying with Supabase Auth & Storage.

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default 'Keeper',
  intro text not null default '',
  avatar_storage_path text,
  theme jsonb not null default '{"preset":"midnight","personalAccent":"#C29B6B","personalBase":"midnight-dark","grainIntensity":0.04,"defaultLetterFont":"serif"}'::jsonb,
  custom_categories text[] not null default array['Letters to Myself','Between Us','Field Notes','Milestones','Soundtracks'],
  notification_prefs jsonb not null default '{"openingReminders":true,"collaborationUpdates":true,"invitationAlerts":true,"dailyResurfacing":true}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

-- 2. Capsules
create table if not exists public.capsules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  opening_message text not null default '',
  category text not null default 'Letters to Myself',
  milestone_type text not null default 'none',
  milestone_label text not null default '',
  status text not null default 'draft' check (status in ('draft', 'sealed', 'opened')),
  unlock_at timestamptz not null,
  sealed_at timestamptz,
  opened_at timestamptz,
  cover_storage_path text,
  is_collaborative boolean not null default false,
  visibility_mode text not null default 'private_envelopes' check (visibility_mode in ('private_envelopes', 'shared_open')),
  letter_font text not null default 'serif' check (letter_font in ('serif', 'handwriting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.capsules enable row level security;

-- 3. Contributors
create table if not exists public.capsule_contributors (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.capsules(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'contributor' check (role in ('owner', 'contributor')),
  status text not null default 'joined' check (status in ('invited', 'joined', 'contributed')),
  joined_at timestamptz not null default now(),
  unique (capsule_id, user_id)
);

alter table public.capsule_contributors enable row level security;

create policy "capsules_member_select"
  on public.capsules for select
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.capsule_contributors cc
      where cc.capsule_id = id and cc.user_id = auth.uid()
    )
  );

create policy "capsules_owner_insert"
  on public.capsules for insert
  with check (owner_id = auth.uid());

create policy "capsules_owner_update"
  on public.capsules for update
  using (owner_id = auth.uid());

create policy "capsules_owner_delete"
  on public.capsules for delete
  using (owner_id = auth.uid());

create policy "contributors_member_select"
  on public.capsule_contributors for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.capsules c
      where c.id = capsule_id and c.owner_id = auth.uid()
    )
  );

create policy "contributors_owner_manage"
  on public.capsule_contributors for all
  using (
    exists (
      select 1 from public.capsules c
      where c.id = capsule_id and c.owner_id = auth.uid()
    )
  );

-- 4. Individual Envelopes / Contributions (Server-Time Unlock Enforced in RLS!)
create table if not exists public.capsule_contributions (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.capsules(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  letter_body text not null default '',
  letter_font text not null default 'serif',
  music jsonb,
  notes text[] not null default array[]::text[],
  is_private_until_unlock boolean not null default true,
  sealed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (capsule_id, author_id)
);

alter table public.capsule_contributions enable row level security;

create policy "contributions_strict_unlock_select"
  on public.capsule_contributions for select
  using (
    exists (
      select 1 from public.capsules c
      where c.id = capsule_id
        and (
          c.owner_id = auth.uid()
          or exists (
            select 1 from public.capsule_contributors cc
            where cc.capsule_id = c.id and cc.user_id = auth.uid()
          )
        )
        and (
          c.status = 'opened'
          or (c.status = 'sealed' and now() >= c.unlock_at)
          or (c.status = 'draft' and author_id = auth.uid())
          or (author_id = auth.uid() and sealed_at is null)
          or (c.visibility_mode = 'shared_open' and c.status = 'sealed' and author_id = auth.uid())
        )
    )
  );

create policy "contributions_author_upsert"
  on public.capsule_contributions for insert
  with check (author_id = auth.uid());

create policy "contributions_author_update"
  on public.capsule_contributions for update
  using (author_id = auth.uid() and sealed_at is null);

-- 5. Media (Private Bucket Metadata)
create table if not exists public.capsule_media (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid references public.capsules(id) on delete cascade,
  contribution_id uuid references public.capsule_contributions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('photo', 'audio', 'video', 'file', 'avatar')),
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  caption text not null default '',
  storage_path text not null,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.capsule_media enable row level security;

create policy "media_strict_unlock_select"
  on public.capsule_media for select
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.capsules c
      where c.id = capsule_id
        and (
          c.owner_id = auth.uid()
          or exists (
            select 1 from public.capsule_contributors cc
            where cc.capsule_id = c.id and cc.user_id = auth.uid()
          )
        )
        and (is_cover = true or c.status = 'opened' or now() >= c.unlock_at)
    )
  );

create policy "media_owner_insert"
  on public.capsule_media for insert
  with check (owner_id = auth.uid());

create policy "media_owner_delete"
  on public.capsule_media for delete
  using (owner_id = auth.uid());

-- 6. Expiring Invitations
create table if not exists public.capsule_invitations (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.capsules(id) on delete cascade,
  token text not null unique,
  invited_email text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  permission text not null default 'contribute_private' check (permission in ('contribute_private', 'contribute_shared')),
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles(id),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.capsule_invitations enable row level security;

create policy "invitations_owner_manage"
  on public.capsule_invitations for all
  using (created_by = auth.uid());

-- 7. Milestones & Calendar Notes
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  date date not null,
  type text not null default 'custom',
  recurring_yearly boolean not null default false,
  note text not null default '',
  linked_capsule_id uuid references public.capsules(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.milestones enable row level security;
create policy "milestones_own_all" on public.milestones for all using (owner_id = auth.uid());

create table if not exists public.calendar_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  body text not null,
  mood text not null default '',
  song_title text not null default '',
  song_artist text not null default '',
  created_at timestamptz not null default now()
);

alter table public.calendar_notes enable row level security;
create policy "calendar_notes_own_all" on public.calendar_notes for all using (owner_id = auth.uid());

-- 8. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  href text not null default '/',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
create policy "notifications_own_all" on public.notifications for all using (user_id = auth.uid());

-- 9. Private Storage Bucket (never public!)
insert into storage.buckets (id, name, public)
values ('capsule-vault', 'capsule-vault', false)
on conflict (id) do nothing;

create policy "vault_authenticated_upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'capsule-vault' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "vault_owner_read"
  on storage.objects for select to authenticated
  using (bucket_id = 'capsule-vault' and (storage.foldername(name))[1] = auth.uid()::text);
