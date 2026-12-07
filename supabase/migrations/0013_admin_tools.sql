-- Admin tooling: announcements, role-permission editing, scheduler.
insert into public.permissions(key, label) values ('notifications.send', 'Send announcements to customers or nutritionists') on conflict do nothing;

-- Announcements: one in-app notification per active recipient (emailed by the normal sweep).
create or replace function public.admin_broadcast(p_audience text, p_title text, p_body text, p_link text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int; tag text := 'broadcast:' || gen_random_uuid();
begin
  perform public.require_permission('notifications.send');
  if p_audience not in ('customers','nutritionists','everyone') then raise exception 'invalid audience'; end if;
  if coalesce(trim(p_title), '') = '' or length(p_title) > 120 or length(coalesce(p_body, '')) > 1000 then raise exception 'invalid message'; end if;
  if p_link is not null and p_link !~ '^/[A-Za-z0-9/_?=&.-]*$' then raise exception 'invalid link'; end if;
  insert into public.notifications(user_id, kind, title, body, link, dedupe_key)
  select distinct ur.user_id, 'announcement', trim(p_title), nullif(trim(p_body), ''), p_link, tag
  from public.user_roles ur join public.user_profiles up on up.id = ur.user_id and up.status = 'active'
  where (p_audience in ('customers','everyone') and ur.role_key = 'customer') or (p_audience in ('nutritionists','everyone') and ur.role_key = 'nutritionist');
  get diagnostics n = row_count;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, meta) values (auth.uid(), 'broadcast', 'notifications', tag, jsonb_build_object('audience', p_audience, 'recipients', n, 'title', p_title));
  return n;
end $$;

-- Super Admin edits which permissions Premium/Operations Admin roles hold. Super Admin keeps everything implicitly.
create or replace function public.admin_set_role_permission(p_role text, p_permission text, p_grant boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('super_admin') then raise exception 'Only a Super Admin can change permissions' using errcode = '42501'; end if;
  if p_role not in ('premium_admin','operations_admin') then raise exception 'Only the Premium and Operations Admin roles are configurable'; end if;
  if not exists (select 1 from public.permissions where key = p_permission) then raise exception 'Unknown permission'; end if;
  if p_grant then insert into public.role_permissions(role_key, permission_key) values (p_role, p_permission) on conflict do nothing;
  else delete from public.role_permissions where role_key = p_role and permission_key = p_permission; end if;
end $$;

revoke execute on function public.admin_broadcast(text, text, text, text), public.admin_set_role_permission(text, text, boolean) from public, anon;
grant execute on function public.admin_broadcast(text, text, text, text), public.admin_set_role_permission(text, text, boolean) to authenticated, service_role;

-- Scheduler inside the database: holds expire, balances flag, reminders queue, stale orders close — every 5 minutes, no HTTP needed.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'diet-aid-maintenance';
    perform cron.schedule('diet-aid-maintenance', '*/5 * * * *', 'select public.run_booking_maintenance()');
  end if;
exception when others then raise notice 'pg_cron not scheduled: %', sqlerrm;
end $$;
