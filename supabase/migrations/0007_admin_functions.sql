-- Privileged operations as SECURITY DEFINER functions so that (a) permission is checked in the database,
-- and (b) the acting user stays in the audit trail (auth.uid() is the caller, not the service role).

create or replace function public.require_permission(p text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if public.uid_active() is null or not public.has_permission(p) then
    raise exception 'Not authorised: % required', p using errcode = '42501';
  end if;
end $$;

-- Called by the server AFTER it has created the auth user (service role). Creates the professional profile.
create or replace function public.admin_create_nutritionist(
  p_user_id uuid, p_category uuid, p_qualifications text, p_years smallint,
  p_specializations text[], p_bio text, p_modes public.consultation_mode[], p_photo_path text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  perform public.require_permission('nutritionists.manage');
  if exists (select 1 from public.user_roles where user_id = p_user_id and role_key <> 'nutritionist') then
    raise exception 'User already holds another role' using errcode = '42501';
  end if;
  if not exists (select 1 from public.nutritionist_categories where id = p_category and active) then
    raise exception 'Unknown or inactive category';
  end if;
  insert into public.nutritionists(user_id, category_id, qualifications, years_experience, specializations, bio, consultation_modes, photo_path,
                                   qualifications_verified_by, qualifications_verified_at)
  values (p_user_id, p_category, p_qualifications, p_years, coalesce(p_specializations,'{}'), p_bio, p_modes, p_photo_path, auth.uid(), now())
  returning id into nid;
  insert into public.user_roles(user_id, role_key, granted_by) values (p_user_id, 'nutritionist', auth.uid()) on conflict do nothing;
  return nid;
end $$;

create or replace function public.admin_update_nutritionist(
  p_id uuid, p_qualifications text, p_years smallint, p_specializations text[], p_bio text,
  p_modes public.consultation_mode[], p_is_listed boolean, p_photo_path text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_permission('nutritionists.manage');
  update public.nutritionists set qualifications = p_qualifications, years_experience = p_years, specializations = coalesce(p_specializations,'{}'),
         bio = p_bio, consultation_modes = p_modes, is_listed = p_is_listed, photo_path = coalesce(p_photo_path, photo_path) where id = p_id;
  if not found then raise exception 'Nutritionist not found'; end if;
end $$;

-- Exactly one category at a time; history is written by trigger. Existing bookings keep their snapshot price.
create or replace function public.admin_set_nutritionist_category(p_nutritionist uuid, p_category uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_permission('nutritionists.manage');
  if not exists (select 1 from public.nutritionist_categories where id = p_category and active) then raise exception 'Unknown or inactive category'; end if;
  update public.nutritionists set category_id = p_category where id = p_nutritionist;
  if not found then raise exception 'Nutritionist not found'; end if;
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status public.user_status) returns void
language plpgsql security definer set search_path = public as $$
declare target_is_super boolean; target_is_nutri boolean;
begin
  if public.uid_active() is null then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own account status'; end if;
  select exists (select 1 from public.user_roles where user_id = p_user and role_key = 'super_admin'),
         exists (select 1 from public.user_roles where user_id = p_user and role_key = 'nutritionist')
    into target_is_super, target_is_nutri;
  if target_is_super and not public.has_role('super_admin') then raise exception 'Only a Super Admin can change a Super Admin' using errcode = '42501'; end if;
  if target_is_nutri then perform public.require_permission('nutritionists.manage'); else perform public.require_permission('users.manage'); end if;
  update public.user_profiles set status = p_status where id = p_user;
end $$;

-- Super Admin only: grant/revoke an admin role.
create or replace function public.admin_set_role(p_user uuid, p_role text, p_grant boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('super_admin') then raise exception 'Only a Super Admin can change roles' using errcode = '42501'; end if;
  if p_role in ('customer','nutritionist') then raise exception 'Customer and nutritionist roles are not assignable here'; end if;
  if p_user = auth.uid() and not p_grant and p_role = 'super_admin' then raise exception 'You cannot remove your own Super Admin role'; end if;
  if p_grant then insert into public.user_roles(user_id, role_key, granted_by) values (p_user, p_role, auth.uid()) on conflict do nothing;
  else delete from public.user_roles where user_id = p_user and role_key = p_role; end if;
end $$;

-- Dashboard metrics computed from real records, filtered by the caller's own permissions.
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  if public.has_permission('customers.view') then r := r || jsonb_build_object('customers', (select count(*) from public.customers)); end if;
  if public.has_permission('nutritionists.manage') then
    r := r || jsonb_build_object('active_nutritionists', (select count(*) from public.nutritionists n join public.user_profiles p on p.id = n.user_id where p.status = 'active'));
  end if;
  if public.has_permission('appointments.manage') then
    r := r || jsonb_build_object('appointments_today', (select count(*) from public.appointments where status in ('confirmed','balance_due') and starts_at >= date_trunc('day', now() at time zone 'Africa/Kampala') at time zone 'Africa/Kampala' and starts_at < (date_trunc('day', now() at time zone 'Africa/Kampala') + interval '1 day') at time zone 'Africa/Kampala'),
                              'appointments_upcoming', (select count(*) from public.appointments where status in ('confirmed','balance_due') and starts_at > now()));
  end if;
  if public.has_permission('reports.approve') then r := r || jsonb_build_object('reports_pending', (select count(*) from public.consultation_reports where status = 'submitted')); end if;
  if public.has_permission('inventory.manage') then r := r || jsonb_build_object('low_stock', (select count(*) from public.low_stock_products)); end if;
  return r;
end $$;

grant execute on function public.require_permission(text), public.admin_create_nutritionist(uuid, uuid, text, smallint, text[], text, public.consultation_mode[], text),
  public.admin_update_nutritionist(uuid, text, smallint, text[], text, public.consultation_mode[], boolean, text),
  public.admin_set_nutritionist_category(uuid, uuid), public.admin_set_user_status(uuid, public.user_status),
  public.admin_set_role(uuid, text, boolean), public.admin_overview() to authenticated;
-- default function privileges are PUBLIC-executable; lock down the sensitive helper
revoke execute on function public.require_permission(text) from anon, public;
revoke execute on function public.admin_create_nutritionist(uuid, uuid, text, smallint, text[], text, public.consultation_mode[], text), public.admin_update_nutritionist(uuid, text, smallint, text[], text, public.consultation_mode[], boolean, text),
  public.admin_set_nutritionist_category(uuid, uuid), public.admin_set_user_status(uuid, public.user_status), public.admin_set_role(uuid, text, boolean), public.admin_overview() from anon, public;
grant execute on function public.require_permission(text), public.admin_create_nutritionist(uuid, uuid, text, smallint, text[], text, public.consultation_mode[], text),
  public.admin_update_nutritionist(uuid, text, smallint, text[], text, public.consultation_mode[], boolean, text),
  public.admin_set_nutritionist_category(uuid, uuid), public.admin_set_user_status(uuid, public.user_status),
  public.admin_set_role(uuid, text, boolean), public.admin_overview() to authenticated, service_role;
