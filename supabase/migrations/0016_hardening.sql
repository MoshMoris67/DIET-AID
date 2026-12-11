-- Stage 6: security hardening, abuse limits, upload limits, data-subject rights.

-- ---------- 1. least-privilege function grants ----------
-- Audit entries may only be written by the database itself or the server (service role). Before this, anyone could forge them.
revoke execute on function public.write_audit(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.write_audit(uuid, text, text, text, jsonb) to service_role;
-- internal helpers: used only inside SECURITY DEFINER functions (which run as the owner)
revoke execute on function public.require_permission(text), public.setting_num(text, numeric), public.business_tz(), public.slot_is_free(uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.require_permission(text), public.setting_num(text, numeric), public.business_tz(), public.slot_is_free(uuid, uuid, timestamptz) to service_role;
revoke execute on function public.log_sensitive_access(text, text) from public, anon;
-- trigger functions are never meant to be called directly
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prorettype = 'trigger'::regtype loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
-- the public directory view is read-only
revoke all on public.public_nutritionists from anon, authenticated;
grant select on public.public_nutritionists to anon, authenticated;
-- future functions are private until a migration grants them explicitly
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

-- ---------- 2. abuse limits ----------
create table if not exists public.rate_limits (key text primary key, window_start timestamptz not null default now(), hits int not null default 0);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
create or replace function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare h int;
begin
  insert into public.rate_limits(key, window_start, hits) values (left(p_key, 200), now(), 1)
  on conflict (key) do update set
    hits = case when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then 1 else public.rate_limits.hits + 1 end,
    window_start = case when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then now() else public.rate_limits.window_start end
  returning hits into h;
  return h <= p_limit;
end $$;
revoke execute on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

-- a customer can hold at most 3 unpaid slots at a time (prevents locking up a nutritionist's calendar)
create or replace function public.book_appointment(p_nutritionist uuid, p_service uuid, p_mode public.consultation_mode, p_starts_at timestamptz,
  p_contact_phone text default null, p_notes text default null, p_location jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); n record; svc record; cat record; pct numeric; price bigint; dep bigint; appt uuid;
begin
  if me is null or not exists (select 1 from public.customers where user_id = me) then raise exception 'Only customers can book' using errcode = '42501'; end if;
  if not exists (select 1 from public.nutrition_assessments where customer_id = me) then raise exception 'assessment_required'; end if;
  if (select count(*) from public.appointments where customer_id = me and status = 'pending_payment' and hold_expires_at > now()) >= 3 then raise exception 'too_many_holds'; end if;
  select * into n from public.nutritionists where id = p_nutritionist and is_listed;
  if not found then raise exception 'nutritionist_unavailable'; end if;
  if not (p_mode = any (n.consultation_modes)) then raise exception 'mode_not_offered'; end if;
  select * into svc from public.consultation_services where id = p_service and active;
  if not found then raise exception 'service_unavailable'; end if;
  select * into cat from public.nutritionist_categories where id = n.category_id;
  if p_mode = 'telephone' and coalesce(trim(p_contact_phone), '') = '' then raise exception 'phone_required'; end if;
  if p_mode = 'physical' and coalesce(trim(p_location ->> 'address'), '') = '' then raise exception 'location_required'; end if;
  perform public.release_expired_holds();
  if not public.slot_is_free(p_nutritionist, p_service, p_starts_at) then raise exception 'slot_taken'; end if;
  pct := public.setting_num('booking.deposit_percent', 50);
  price := cat.consultation_fee; dep := round(price * pct / 100.0);
  begin
    insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes,
        price_minor, currency, deposit_percent, deposit_minor, contact_phone, customer_notes, hold_expires_at)
    values (me, p_nutritionist, cat.id, svc.id, p_mode, 'pending_payment', p_starts_at, p_starts_at + make_interval(mins => svc.duration_minutes), svc.duration_minutes,
        price, cat.currency, pct, dep, nullif(trim(p_contact_phone), ''), nullif(trim(p_notes), ''), now() + make_interval(mins => public.setting_num('booking.hold_minutes', 15)::int))
    returning id into appt;
  exception when exclusion_violation then raise exception 'slot_taken';
  end;
  if p_mode = 'physical' then
    insert into public.appointment_locations(appointment_id, predefined_location_id, name, address, directions, contact_details, instructions)
    values (appt, nullif(p_location ->> 'predefined_location_id', '')::uuid, p_location ->> 'name', p_location ->> 'address', p_location ->> 'directions', p_location ->> 'contact_details', p_location ->> 'instructions');
  end if;
  return appt;
end $$;

create or replace function public.run_booking_maintenance() returns jsonb language plpgsql security definer set search_path = public as $$
declare base jsonb; closed int;
begin
  base := public.run_booking_maintenance_v1(); closed := public.close_stale_orders();
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return base || jsonb_build_object('stale_orders_closed', closed);
end $$;
grant execute on function public.book_appointment(uuid, uuid, public.consultation_mode, timestamptz, text, text, jsonb) to authenticated, service_role;

-- ---------- 3. upload limits enforced by storage itself ----------
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['application/pdf','image/jpeg','image/png'] where id = 'assessment-documents';
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['application/pdf'] where id in ('reports','receipts');
update storage.buckets set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id in ('nutritionist-photos','product-images');
update storage.buckets set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'avatars';

-- ---------- 4. data-subject rights (access, correction, erasure) ----------
create or replace function public.export_my_data() returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); r jsonb;
begin
  if me is null then raise exception 'Not authorised' using errcode = '42501'; end if;
  select jsonb_build_object(
    'generated_at', now(),
    'profile', (select to_jsonb(p) - 'avatar_path' from public.user_profiles p where p.id = me),
    'assessments', coalesce((select jsonb_agg(to_jsonb(a) - 'customer_id' order by a.created_at) from public.nutrition_assessments a where a.customer_id = me), '[]'),
    'uploaded_documents', coalesce((select jsonb_agg(jsonb_build_object('file_name', d.file_name, 'type', d.mime_type, 'size_bytes', d.size_bytes, 'uploaded_at', d.created_at)) from public.assessment_documents d where d.customer_id = me), '[]'),
    'progress', coalesce((select jsonb_agg(to_jsonb(g) - 'customer_id' order by g.recorded_on) from public.progress_records g where g.customer_id = me), '[]'),
    'appointments', coalesce((select jsonb_agg(jsonb_build_object('reference', a.reference, 'status', a.status, 'mode', a.mode, 'starts_at', a.starts_at, 'price', a.price_minor, 'currency', a.currency) order by a.starts_at) from public.appointments a where a.customer_id = me), '[]'),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('reference', p.reference, 'amount', p.amount, 'currency', p.currency, 'status', p.status, 'method', p.method, 'paid_at', p.paid_at) order by p.created_at) from public.payments p where p.customer_id = me), '[]'),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('order_no', o.order_no, 'status', o.status, 'total', o.total, 'placed_at', o.placed_at, 'delivery_location', o.delivery_location, 'items', (select jsonb_agg(jsonb_build_object('product', i.product_name, 'quantity', i.quantity, 'unit_price', i.unit_price)) from public.order_items i where i.order_id = o.id)) order by o.placed_at) from public.orders o where o.customer_id = me), '[]'),
    'meal_plans', coalesce((select jsonb_agg(jsonb_build_object('title', m.title, 'status', m.status, 'goals', m.goals, 'items', (select jsonb_agg(jsonb_build_object('day', i.day_index, 'meal', i.meal_type, 'foods', i.food_items, 'portion', i.portion)) from public.meal_plan_items i where i.meal_plan_id = m.id))) from public.meal_plans m where m.customer_id = me and m.status in ('active','completed')), '[]'),
    'approved_reports', coalesce((select jsonb_agg(jsonb_build_object('approved_at', c.approved_at, 'content', c.content)) from public.consultation_reports c where c.customer_id = me and c.status = 'approved'), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('sent_by_me', m.sender_id = me, 'body', m.body, 'at', m.created_at) order by m.created_at) from public.messages m join public.conversations cv on cv.id = m.conversation_id where cv.customer_id = me), '[]')
  ) into r;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id) values (me, 'data_export', 'user_profiles', me::text);
  return r;
end $$;

create or replace function public.request_account_deletion() returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active();
begin
  if me is null or not exists (select 1 from public.customers where user_id = me) then raise exception 'Only customers can request deletion' using errcode = '42501'; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id) values (me, 'deletion_requested', 'user_profiles', me::text);
  perform public.notify_permission('users.manage', 'deletion_request', 'Account deletion requested', (select full_name from public.user_profiles where id = me) || ' asked for their account and personal data to be deleted.', '/admin/customers/' || me, 'delreq:' || me || ':' || to_char(now(), 'YYYYMMDD'));
end $$;

-- Erasure: scrubs personal data but KEEPS financial and audit records (legal retention). Super Admin only.
create or replace function public.admin_anonymise_customer(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('super_admin') then raise exception 'Only a Super Admin can erase a customer' using errcode = '42501'; end if;
  if not exists (select 1 from public.customers where user_id = p_user) or exists (select 1 from public.user_roles where user_id = p_user and role_key <> 'customer') then raise exception 'not_a_customer'; end if;
  if exists (select 1 from public.appointments where customer_id = p_user and status in ('pending_payment','confirmed','balance_due') and starts_at > now() - interval '1 day')
     or exists (select 1 from public.orders where customer_id = p_user and status in ('pending','confirmed','processing','dispatched')) then raise exception 'open_items'; end if;
  update public.user_profiles set full_name = 'Deleted customer', email = 'deleted+' || id || '@deleted.invalid', phone = null, date_of_birth = null, gender = null, location = null, seeking_reason = null, avatar_path = null, status = 'deactivated' where id = p_user;
  delete from public.nutrition_assessments where customer_id = p_user;       -- cascades to document records
  delete from public.progress_records where customer_id = p_user;
  delete from public.cart_items where cart_id in (select id from public.carts where customer_id = p_user);
  delete from public.notifications where user_id = p_user;
  update public.messages set body = '[deleted]' where conversation_id in (select id from public.conversations where customer_id = p_user);
  update public.orders set delivery_address = case when fulfilment = 'delivery' then '[removed]' end, delivery_phone = null, delivery_location = null where customer_id = p_user;
  update public.appointments set contact_phone = null, customer_notes = null where customer_id = p_user;
  update public.appointment_locations set address = '[removed]', directions = null, contact_details = null where appointment_id in (select id from public.appointments where customer_id = p_user) and name = 'Customer-entered address';
  delete from public.user_roles where user_id = p_user;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id) values (auth.uid(), 'customer_erased', 'user_profiles', p_user::text);
end $$;
revoke execute on function public.export_my_data(), public.request_account_deletion(), public.admin_anonymise_customer(uuid) from public, anon;
grant execute on function public.export_my_data(), public.request_account_deletion(), public.admin_anonymise_customer(uuid) to authenticated, service_role;
