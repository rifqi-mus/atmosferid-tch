begin;

create table if not exists public.admin_notification (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.client(id) on delete cascade,
  project_id uuid not null references public.project(id) on delete cascade,
  event_type text not null check (event_type in ('brief_approved','demo_ready','demo_failed')),
  object_id text not null,
  title text not null,
  body text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (recipient_id, project_id, event_type, object_id)
);

create index if not exists admin_notification_inbox_idx
  on public.admin_notification(recipient_id, read_at, created_at desc);

alter table public.admin_notification enable row level security;
revoke all on public.admin_notification from anon, authenticated;
grant all on public.admin_notification to service_role;

create or replace function public.notify_project_admins(
  p_project_id uuid,
  p_event_type text,
  p_object_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  project_title text;
  notification_title text;
  notification_body text;
  inserted_count integer;
begin
  if p_event_type is null or p_event_type not in ('brief_approved','demo_ready','demo_failed') or p_object_id is null then
    raise exception 'ADMIN_NOTIFICATION_EVENT_INVALID';
  end if;

  select title into project_title from public.project where id = p_project_id;
  if not found then raise exception 'ADMIN_NOTIFICATION_PROJECT_NOT_FOUND'; end if;

  notification_title := case p_event_type
    when 'brief_approved' then 'Brief disetujui'
    when 'demo_ready' then 'Demo siap'
    else 'Proses demo gagal'
  end;
  notification_body := case p_event_type
    when 'brief_approved' then 'Brief project "' || project_title || '" telah disetujui client.'
    when 'demo_ready' then 'Demo project "' || project_title || '" sudah lolos pemeriksaan dan aktif.'
    else 'Proses demo project "' || project_title || '" gagal setelah percobaan ulang.'
  end;

  insert into public.admin_notification(recipient_id, project_id, event_type, object_id, title, body, metadata)
  select c.id, p_project_id, p_event_type, p_object_id, notification_title, notification_body, coalesce(p_metadata, '{}'::jsonb)
  from public.client c
  where c.is_admin = true
  on conflict (recipient_id, project_id, event_type, object_id) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.notify_project_admins(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.notify_project_admins(uuid, text, text, jsonb) to service_role;

commit;
