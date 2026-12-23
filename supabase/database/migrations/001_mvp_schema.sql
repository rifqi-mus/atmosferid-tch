begin;

create extension if not exists pgcrypto;

create table if not exists public.client (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  phone text,
  display_name text not null default '',
  business_name text not null default '',
  business_field text not null default '',
  city text not null default '',
  is_admin boolean not null default false,
  representative_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.client(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  status text not null default 'interview' check (status in ('interview','brief_review','queued','generating','checking','ready','failed','needs_admin')),
  admin_approval_required boolean not null default false,
  admin_approved_at timestamptz,
  active_demo_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.consent (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.client(id) on delete cascade,
  project_id uuid references public.project(id) on delete cascade,
  consent_type text not null check (consent_type in ('terms','privacy','voice_recording','representative')),
  document_version text not null,
  granted boolean not null,
  granted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.message (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project(id) on delete cascade,
  role text not null check (role in ('client','assistant','system')),
  content text not null check (char_length(content) <= 12000),
  kind text not null default 'text' check (kind in ('text','transcript')),
  interview_key text,
  created_at timestamptz not null default now()
);

create table if not exists public.brief (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project(id) on delete cascade,
  version integer not null check (version > 0),
  content jsonb not null default '{}'::jsonb,
  completeness jsonb not null default '{}'::jsonb,
  approved_at timestamptz,
  approved_by uuid references public.client(id),
  created_at timestamptz not null default now(),
  unique(project_id, version)
);

create table if not exists public.demo_version (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project(id) on delete cascade,
  version integer not null check (version > 0),
  source_revision_id uuid,
  status text not null default 'queued' check (status in ('queued','generating','checking','active','failed','superseded')),
  private_url text,
  access_token_hash text,
  token_expires_at timestamptz,
  checker_result jsonb,
  token_usage jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(project_id, version)
);

create table if not exists public.revision (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.project(id) on delete cascade,
  base_demo_version_id uuid not null references public.demo_version(id),
  status text not null default 'draft' check (status in ('draft','queued','generating','checking','active','failed','out_of_scope')),
  summary text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.revision_item (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.revision(id) on delete cascade,
  atm_id text not null check (char_length(atm_id) between 1 and 120),
  instruction text not null check (char_length(trim(instruction)) between 15 and 2000),
  insert_after text check (insert_after is null or char_length(insert_after) <= 120),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  project_id uuid references public.project(id) on delete cascade,
  action text not null,
  object_type text not null,
  object_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.project add constraint project_active_demo_fk foreign key (active_demo_version_id) references public.demo_version(id) deferrable initially deferred;
alter table public.demo_version add constraint demo_source_revision_fk foreign key (source_revision_id) references public.revision(id) deferrable initially deferred;

create index if not exists project_client_updated_idx on public.project(client_id, updated_at desc);
create index if not exists message_project_created_idx on public.message(project_id, created_at);
create index if not exists brief_project_version_idx on public.brief(project_id, version desc);
create index if not exists demo_project_version_idx on public.demo_version(project_id, version desc);
create index if not exists audit_project_created_idx on public.audit_log(project_id, created_at desc);

alter table public.client enable row level security;
alter table public.project enable row level security;
alter table public.consent enable row level security;
alter table public.message enable row level security;
alter table public.brief enable row level security;
alter table public.demo_version enable row level security;
alter table public.revision enable row level security;
alter table public.revision_item enable row level security;
alter table public.audit_log enable row level security;

-- Browser auth may only read/update its own profile. Project data is accessed through the API.
grant select, update on public.client to authenticated;
create policy client_own_select on public.client for select to authenticated using (id = auth.uid());
create policy client_own_update on public.client for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- No anon/authenticated policies on project data: API verifies JWT and ownership, then uses server secret.
revoke all on public.project, public.consent, public.message, public.brief, public.demo_version, public.revision, public.revision_item, public.audit_log from anon, authenticated;
grant all on public.project, public.consent, public.message, public.brief, public.demo_version, public.revision, public.revision_item, public.audit_log to service_role;
grant all on public.client to service_role;

commit;
