begin;

create or replace function public.admin_rollback_demo_version(
  p_project_id uuid,
  p_demo_version_id uuid,
  p_actor_id uuid,
  p_private_url text,
  p_access_token_hash text,
  p_token_expires_at timestamptz
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  project_row public.project%rowtype;
  target_demo public.demo_version%rowtype;
begin
  select * into project_row
  from public.project
  where id = p_project_id
  for update;

  if not found then
    raise exception 'ROLLBACK_PROJECT_NOT_FOUND';
  end if;

  select * into target_demo
  from public.demo_version
  where id = p_demo_version_id and project_id = p_project_id
  for update;

  if not found
    or target_demo.status <> 'superseded'
    or coalesce(target_demo.checker_result->>'passed', 'false') <> 'true'
    or p_private_url is null
    or p_access_token_hash is null
    or p_token_expires_at <= now() then
    raise exception 'ROLLBACK_VERSION_INVALID';
  end if;

  update public.demo_version
  set status = 'superseded'
  where project_id = p_project_id and status = 'active' and id <> p_demo_version_id;

  update public.demo_version
  set status = 'active',
      private_url = p_private_url,
      access_token_hash = p_access_token_hash,
      token_expires_at = p_token_expires_at
  where id = p_demo_version_id;

  update public.project
  set active_demo_version_id = p_demo_version_id,
      status = 'ready',
      updated_at = now()
  where id = p_project_id;

  insert into public.audit_log(actor_id, project_id, action, object_type, object_id, metadata)
  values (p_actor_id, p_project_id, 'demo.rollback_activated', 'demo_version', p_demo_version_id::text,
          jsonb_build_object('version', target_demo.version));

  return target_demo.version;
end;
$$;

revoke all on function public.admin_rollback_demo_version(uuid, uuid, uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_rollback_demo_version(uuid, uuid, uuid, text, text, timestamptz) to service_role;

commit;
