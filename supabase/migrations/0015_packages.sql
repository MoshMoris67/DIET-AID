-- Consultation packages: purchase, payment allocation, session tracking, booking, expiry.
alter table public.consultation_packages add column if not exists discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100);
alter table public.payment_allocations add column if not exists package_id uuid references public.customer_packages(id);
create index if not exists allocations_package_idx on public.payment_allocations(package_id);
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.payment_allocations'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%consultation_deposit%' loop
    execute format('alter table public.payment_allocations drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.payment_allocations add constraint payment_allocations_target_check check (
     (kind in ('consultation_deposit','consultation_balance') and appointment_id is not null and order_id is null and package_id is null)
  or (kind in ('product','delivery') and order_id is not null and appointment_id is null and package_id is null)
  or (kind = 'package' and package_id is not null and appointment_id is null and order_id is null));

-- sessions_used is always derived from the appointments themselves (cancelled / rescheduled sessions are returned automatically)
create or replace function public.sync_package_usage() returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.package_id, old.package_id);
begin
  if pid is not null then
    update public.customer_packages set sessions_used = (select count(*) from public.appointments where package_id = pid and status in ('pending_payment','confirmed','balance_due','completed','no_show')),
           status = case when status = 'active' and (select count(*) from public.appointments where package_id = pid and status in ('completed','no_show')) >= sessions_total then 'completed' else status end
     where id = pid;
  end if;
  return coalesce(new, old);
end $$;
create trigger trg_sync_package_usage after insert or update of status on public.appointments for each row execute function public.sync_package_usage();
create trigger audit_customer_packages after insert or update or delete on public.customer_packages for each row execute function public.audit_row_change('id');

create or replace view public.appointment_balances with (security_invoker = true) as
select a.id as appointment_id, a.price_minor,
       case when a.package_id is not null then a.price_minor::numeric else coalesce(sum(pa.amount) filter (where p.status in ('successful','partially_refunded')), 0) end as paid_minor,
       case when a.package_id is not null then 0::numeric else a.price_minor - coalesce(sum(pa.amount) filter (where p.status in ('successful','partially_refunded')), 0) end as balance_minor
from public.appointments a
left join public.payment_allocations pa on pa.appointment_id = a.id and pa.kind in ('consultation_deposit','consultation_balance')
left join public.payments p on p.id = pa.payment_id
group by a.id;

create or replace function public.purchase_package(p_package uuid, p_nutritionist uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); pk record; cat record; price bigint; cid uuid;
begin
  if me is null or not exists (select 1 from public.customers where user_id = me) then raise exception 'Only customers can buy packages' using errcode = '42501'; end if;
  select * into pk from public.consultation_packages where id = p_package and active; if not found then raise exception 'package_unavailable'; end if;
  select c.* into cat from public.nutritionists n join public.nutritionist_categories c on c.id = n.category_id join public.user_profiles u on u.id = n.user_id and u.status = 'active' where n.id = p_nutritionist and n.is_listed;
  if not found then raise exception 'nutritionist_unavailable'; end if;
  select id into cid from public.customer_packages where customer_id = me and package_id = p_package and nutritionist_id = p_nutritionist and status = 'pending_payment' limit 1;
  if cid is not null then return cid; end if;
  price := round(cat.consultation_fee * pk.session_count * (1 - pk.discount_percent / 100.0));
  insert into public.customer_packages(customer_id, package_id, nutritionist_id, sessions_total, price_minor, currency, status) values (me, p_package, p_nutritionist, pk.session_count, price, cat.currency, 'pending_payment') returning id into cid;
  return cid;
end $$;

create or replace function public.create_package_payment(p_customer_package uuid)
returns table (payment_id uuid, reference text, amount bigint, currency char(3)) language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); cp record; pid uuid; ref text;
begin
  select * into cp from public.customer_packages where id = p_customer_package;
  if not found or cp.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
  if cp.status <> 'pending_payment' then raise exception 'not_payable'; end if;
  if cp.price_minor <= 0 then raise exception 'nothing_due'; end if;
  insert into public.payments(customer_id, provider, amount, currency) values (me, 'pesapal', cp.price_minor, cp.currency) returning id, payments.reference into pid, ref;
  insert into public.payment_allocations(payment_id, kind, package_id, amount) values (pid, 'package', cp.id, cp.price_minor);
  return query select pid, ref, cp.price_minor, cp.currency;
end $$;

-- Book one session from a paid package: confirmed immediately, no deposit, same slot/overlap protection as normal bookings.
create or replace function public.book_appointment_with_package(p_cp uuid, p_service uuid, p_mode public.consultation_mode, p_starts_at timestamptz,
  p_contact_phone text default null, p_notes text default null, p_location jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); cp record; n record; svc record; per bigint; appt uuid; used int;
begin
  select * into cp from public.customer_packages where id = p_cp for update;
  if me is null or not found or cp.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
  if cp.status <> 'active' then raise exception 'package_not_active'; end if;
  if cp.expires_at is not null and p_starts_at > cp.expires_at then raise exception 'package_expired'; end if;
  select count(*) into used from public.appointments where package_id = cp.id and status in ('pending_payment','confirmed','balance_due','completed','no_show');
  if used >= cp.sessions_total then raise exception 'package_exhausted'; end if;
  if not exists (select 1 from public.nutrition_assessments where customer_id = me) then raise exception 'assessment_required'; end if;
  select * into n from public.nutritionists where id = cp.nutritionist_id and is_listed; if not found then raise exception 'nutritionist_unavailable'; end if;
  if not (p_mode = any (n.consultation_modes)) then raise exception 'mode_not_offered'; end if;
  select * into svc from public.consultation_services where id = p_service and active; if not found then raise exception 'service_unavailable'; end if;
  if p_mode = 'telephone' and coalesce(trim(p_contact_phone), '') = '' then raise exception 'phone_required'; end if;
  if p_mode = 'physical' and coalesce(trim(p_location ->> 'address'), '') = '' then raise exception 'location_required'; end if;
  perform public.release_expired_holds();
  if not public.slot_is_free(cp.nutritionist_id, p_service, p_starts_at) then raise exception 'slot_taken'; end if;
  per := round(cp.price_minor::numeric / cp.sessions_total);
  begin
    insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, currency, deposit_percent, deposit_minor, contact_phone, customer_notes, package_id)
    values (me, cp.nutritionist_id, n.category_id, svc.id, p_mode, 'confirmed', p_starts_at, p_starts_at + make_interval(mins => svc.duration_minutes), svc.duration_minutes, per, cp.currency, 100, per,
            nullif(trim(p_contact_phone), ''), nullif(trim(p_notes), ''), cp.id) returning id into appt;
  exception when exclusion_violation then raise exception 'slot_taken'; end;
  if p_mode = 'physical' then
    insert into public.appointment_locations(appointment_id, predefined_location_id, name, address, directions, contact_details, instructions)
    values (appt, nullif(p_location ->> 'predefined_location_id', '')::uuid, p_location ->> 'name', p_location ->> 'address', p_location ->> 'directions', p_location ->> 'contact_details', p_location ->> 'instructions');
  end if;
  insert into public.customer_assignments(nutritionist_id, customer_id) values (cp.nutritionist_id, me) on conflict (nutritionist_id, customer_id) do update set active = true;
  perform public.notify(me, 'booking_confirmed', 'Booking confirmed', 'Your package session is booked (appointment ' || (select reference from public.appointments where id = appt) || ').', '/account/appointments/' || appt, 'confirmed:' || appt);
  perform public.notify(n.user_id, 'new_booking', 'New confirmed booking', 'A package session was booked.', '/nutritionist/appointments', 'booking:' || appt);
  return appt;
end $$;



create or replace function public.apply_payment_result(p_payment uuid, p_event_id text, p_state text, p_amount bigint, p_method text, p_provider_ref text, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare pay record; al record; ap record; od record; ord record; it record; pk record; cp record; ev_id bigint; meth public.payment_method; result text := 'applied'; other_paid boolean;
begin
  insert into public.payment_events(provider, event_id, payment_id, payload) values ('pesapal', p_event_id, p_payment, coalesce(p_payload, '{}'))
    on conflict (provider, event_id) do nothing returning id into ev_id;
  if ev_id is null then return 'duplicate'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then return 'unknown_payment'; end if;
  if p_provider_ref is not null and pay.provider_reference is null then update public.payments set provider_reference = p_provider_ref where id = pay.id; end if;
  meth := case lower(coalesce(p_method, '')) when 'mtnmobilemoney' then 'mtn_mobile_money' when 'mtn' then 'mtn_mobile_money' when 'airtelmoney' then 'airtel_money' when 'airtel' then 'airtel_money'
                when 'visa' then 'card' when 'mastercard' then 'card' when 'card' then 'card' else null end::public.payment_method;
  if p_state = 'pending' then result := 'pending';
  elsif p_state = 'failed' then if pay.status = 'pending' then update public.payments set status = 'failed' where id = pay.id; end if; result := 'failed';
  elsif p_state = 'reversed' then if pay.status = 'successful' then update public.payments set status = 'refunded' where id = pay.id; end if; result := 'reversed';
  elsif p_state = 'successful' then
    if pay.status <> 'pending' and pay.status <> 'failed' then result := 'already_processed';
    elsif p_amount is distinct from pay.amount then result := 'amount_mismatch';
    else
      update public.payments set status = 'successful', verified_at = now(), paid_at = now(), method = coalesce(meth, method) where id = pay.id;
      -- consultation allocations
      for al in select * from public.payment_allocations where payment_id = pay.id and appointment_id is not null loop
        select * into ap from public.appointments where id = al.appointment_id for update;
        if al.kind = 'consultation_deposit' then
          select exists (select 1 from public.payment_allocations o join public.payments op on op.id = o.payment_id
                         where o.appointment_id = ap.id and o.kind = 'consultation_deposit' and op.status = 'successful' and op.id <> pay.id) into other_paid;
          if other_paid then
            insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Duplicate deposit received for the same appointment'); result := 'duplicate_payment_refund_requested';
          elsif ap.status = 'pending_payment' then
            update public.appointments set status = 'confirmed', hold_expires_at = null where id = ap.id; result := case when result = 'applied' then 'applied' else result end;
            insert into public.customer_assignments(nutritionist_id, customer_id) values (ap.nutritionist_id, ap.customer_id) on conflict (nutritionist_id, customer_id) do update set active = true;
            perform public.notify(ap.customer_id, 'booking_confirmed', 'Booking confirmed', 'Your deposit was received and your appointment ' || ap.reference || ' is confirmed.', '/account/appointments/' || ap.id, 'confirmed:' || ap.id);
            perform public.notify((select user_id from public.nutritionists where id = ap.nutritionist_id), 'new_booking', 'New confirmed booking', 'Appointment ' || ap.reference || ' has been booked.', '/nutritionist/appointments', 'booking:' || ap.id);
          elsif ap.status = 'cancelled' and ap.cancel_reason = 'hold_expired' then
            begin
              update public.appointments set status = 'confirmed', hold_expires_at = null, cancelled_at = null, cancel_reason = null where id = ap.id;
              insert into public.customer_assignments(nutritionist_id, customer_id) values (ap.nutritionist_id, ap.customer_id) on conflict (nutritionist_id, customer_id) do update set active = true;
              perform public.notify(ap.customer_id, 'booking_confirmed', 'Booking confirmed', 'Your deposit was received and your appointment ' || ap.reference || ' is confirmed.', '/account/appointments/' || ap.id, 'confirmed:' || ap.id);
            exception when exclusion_violation then
              insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Payment arrived after the slot hold expired and the slot was taken'); result := 'late_payment_slot_lost_refund_requested';
            end;
          else
            insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Payment received for an appointment that is no longer awaiting a deposit'); result := 'unexpected_payment_refund_requested';
          end if;
        else
          if ap.status = 'balance_due' and (select coalesce(sum(o.amount), 0) from public.payment_allocations o join public.payments op on op.id = o.payment_id
              where o.appointment_id = ap.id and op.status = 'successful' and o.kind in ('consultation_deposit','consultation_balance')) >= ap.price_minor then
            update public.appointments set status = 'confirmed' where id = ap.id;
          end if;
        end if;
      end loop;
      -- order allocations (products + delivery)
      for od in select distinct order_id from public.payment_allocations where payment_id = pay.id and order_id is not null loop
        select * into ord from public.orders where id = od.order_id for update;
        if ord.status = 'pending' then
          begin
            for it in select * from public.order_items where order_id = ord.id loop
              insert into public.inventory_movements(product_id, movement_type, quantity, order_item_id, note) values (it.product_id, 'sale', it.quantity, it.id, 'Order ' || ord.order_no);
            end loop;
            update public.orders set status = 'confirmed' where id = ord.id;
            insert into public.order_status_history(order_id, status, note) values (ord.id, 'confirmed', 'Payment verified');
            perform public.notify(ord.customer_id, 'order_confirmed', 'Order confirmed', 'We received your payment for order ' || ord.order_no || '.', '/account/orders/' || ord.id, 'order:' || ord.id);
            perform public.notify_permission('orders.manage', 'new_order', 'New paid order', 'Order ' || ord.order_no || ' is ready for processing.', '/admin/orders/' || ord.id, 'neworder:' || ord.id);
          exception when check_violation or unique_violation then
            update public.orders set tracking_note = 'Payment received but stock was insufficient - refund requested' where id = ord.id;
            insert into public.refunds(payment_id, allocation_id, amount, reason) select pay.id, pa.id, pa.amount, 'Order ' || ord.order_no || ': stock no longer available'
              from public.payment_allocations pa where pa.payment_id = pay.id and pa.order_id = ord.id;
            perform public.notify_permission('orders.manage', 'order_attention', 'Paid order needs attention', 'Order ' || ord.order_no || ' was paid but stock ran out. A refund was requested.', '/admin/orders/' || ord.id, 'shortfall:' || ord.id);
            perform public.notify(ord.customer_id, 'order_attention', 'Problem with your order', 'Sorry, an item sold out before your payment cleared. A refund has been requested for order ' || ord.order_no || '.', '/account/orders/' || ord.id, 'shortfall:' || ord.id);
            result := 'order_stock_shortfall_refund_requested';
          end;
        else
          insert into public.refunds(payment_id, allocation_id, amount, reason) select pay.id, pa.id, pa.amount, 'Order ' || ord.order_no || ' was already paid or closed'
            from public.payment_allocations pa where pa.payment_id = pay.id and pa.order_id = ord.id;
          result := 'duplicate_order_payment_refund_requested';
        end if;
      end loop;
      -- package purchases
      for pk in select * from public.payment_allocations where payment_id = pay.id and package_id is not null loop
        select * into cp from public.customer_packages where id = pk.package_id for update;
        if cp.status = 'pending_payment' then
          update public.customer_packages set status = 'active', purchased_at = now(),
                 expires_at = (select case when expiry_days is null then null else now() + make_interval(days => expiry_days) end from public.consultation_packages where id = cp.package_id)
           where id = cp.id;
          perform public.notify(cp.customer_id, 'package_active', 'Your package is active', 'Your consultation package is paid and ready — book your sessions.', '/account/packages', 'package:' || cp.id);
        else
          insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, pk.id, pk.amount, 'Package was already paid or is no longer awaiting payment'); result := 'duplicate_package_payment_refund_requested';
        end if;
      end loop;
      insert into public.receipts(payment_id, receipt_no) values (pay.id, 'RCT-' || to_char(now(), 'YYMM') || '-' || substr(replace(pay.id::text, '-', ''), 1, 8)) on conflict (payment_id) do nothing;
      perform public.notify(pay.customer_id, 'payment_success', 'Payment received', 'We received your payment ' || pay.reference || '. Your receipt is available.', '/account/payments', 'payment:' || pay.id);
    end if;
  end if;
  update public.payment_events set processed_at = now() where id = ev_id;
  return result;
end $$;

create or replace function public.video_room_access(p_appointment uuid)
returns table (allowed boolean, reason text, role text, opens_at timestamptz, closes_at timestamptz, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; r text; paid bigint; o timestamptz; c timestamptz;
begin
  select * into a from public.appointments where id = p_appointment;
  if me is null or not found then return query select false, 'not_authorised', null::text, null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz; return; end if;
  if a.customer_id = me then r := 'customer';
  elsif a.nutritionist_id = public.my_nutritionist_id() then r := 'nutritionist';
  elsif public.has_permission('video.join') then r := 'admin';
  else return query select false, 'not_authorised', null::text, null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz; return; end if;
  o := a.starts_at - make_interval(mins => public.setting_num('video.access_opens_minutes_before', 10)::int);
  c := a.ends_at + make_interval(mins => public.setting_num('video.access_closes_minutes_after', 15)::int);
  if a.mode <> 'online_video' then return query select false, 'not_video', r, o, c, a.starts_at, a.ends_at; return; end if;
  if a.status not in ('confirmed','balance_due','completed') then return query select false, 'not_active', r, o, c, a.starts_at, a.ends_at; return; end if;
  if now() < o then return query select false, 'too_early', r, o, c, a.starts_at, a.ends_at; return; end if;
  if now() > c then return query select false, 'closed', r, o, c, a.starts_at, a.ends_at; return; end if;
  if r = 'customer' and a.package_id is null and coalesce((select value #>> '{}' from public.business_settings where key = 'video.require_full_payment'), 'true') = 'true' then
    select coalesce(sum(pa.amount), 0) into paid from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
      where pa.appointment_id = a.id and p.status in ('successful','partially_refunded') and pa.kind in ('consultation_deposit','consultation_balance');
    if paid < a.price_minor then return query select false, 'balance_unpaid', r, o, c, a.starts_at, a.ends_at; return; end if;
  end if;
  return query select true, 'ok', r, o, c, a.starts_at, a.ends_at;
end $$;

create or replace function public.run_booking_maintenance_v1() returns jsonb language plpgsql security definer set search_path = public as $$
declare released int; due int := 0; reminded int := 0; a record;
begin
  released := public.release_expired_holds();
  update public.customer_packages set status = 'expired' where status = 'active' and expires_at is not null and expires_at < now();
  for a in select ap.* from public.appointments ap
           left join lateral (select coalesce(sum(pa.amount), 0) paid from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
                              where pa.appointment_id = ap.id and p.status = 'successful' and pa.kind in ('consultation_deposit','consultation_balance')) x on true
           where ap.status = 'confirmed' and ap.package_id is null and x.paid < ap.price_minor and ap.starts_at > now()
             and ap.starts_at - now() <= make_interval(hours => public.setting_num('booking.balance_due_hours', 24)::int) loop
    update public.appointments set status = 'balance_due' where id = a.id; due := due + 1;
    perform public.notify(a.customer_id, 'balance_due', 'Balance due', 'Please pay the remaining balance before your consultation.', '/account/appointments/' || a.id, 'balance:' || a.id);
  end loop;
  for a in select * from public.appointments where status in ('confirmed','balance_due') and starts_at > now()
           and starts_at <= now() + make_interval(mins => public.setting_num('booking.reminder_lead_minutes', 60)::int) loop
    perform public.notify(a.customer_id, 'appointment_reminder', 'Your consultation starts soon', 'Appointment ' || a.reference || ' starts within the hour.', '/account/appointments/' || a.id, 'reminder:' || a.id);
    perform public.notify((select user_id from public.nutritionists where id = a.nutritionist_id), 'appointment_reminder', 'Consultation starts soon', 'Appointment ' || a.reference || ' starts within the hour.', '/nutritionist/appointments', 'reminder:' || a.id);
    reminded := reminded + 1;
  end loop;
  return jsonb_build_object('holds_released', released, 'marked_balance_due', due, 'reminders_considered', reminded);
end $$;

create or replace function public.finance_ledger(p_from date, p_to date, p_method text default null)
returns table (paid_at timestamptz, payment_ref text, method text, kind text, amount bigint, currency char(3), customer_name text, related text)
language plpgsql stable security definer set search_path = public as $$
declare tz text := public.business_tz();
begin
  perform public.require_permission('finance.view');
  return query
  select p.paid_at, p.reference, p.method::text, pa.kind::text, pa.amount, p.currency, up.full_name,
         coalesce(a.reference, o.order_no, 'Package ' || upper(substr(cp.id::text, 1, 8)))
  from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
  left join public.appointments a on a.id = pa.appointment_id left join public.orders o on o.id = pa.order_id left join public.customer_packages cp on cp.id = pa.package_id
  left join public.user_profiles up on up.id = p.customer_id
  where p.status in ('successful','partially_refunded','refunded') and p.paid_at is not null
    and (p.paid_at at time zone tz)::date between p_from and p_to and (p_method is null or p_method = '' or p.method::text = p_method)
  order by p.paid_at;
end $$;

create or replace function public.finance_summary(p_from date, p_to date, p_method text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text := public.business_tz(); r jsonb;
begin
  perform public.require_permission('finance.view');
  select jsonb_build_object(
    'consultation_revenue', coalesce(sum(amount) filter (where kind in ('consultation_deposit','consultation_balance','package')), 0),
    'package_revenue', coalesce(sum(amount) filter (where kind = 'package'), 0),
    'deposits_received', coalesce(sum(amount) filter (where kind = 'consultation_deposit'), 0),
    'balances_received', coalesce(sum(amount) filter (where kind = 'consultation_balance'), 0),
    'product_revenue', coalesce(sum(amount) filter (where kind = 'product'), 0),
    'delivery_revenue', coalesce(sum(amount) filter (where kind = 'delivery'), 0),
    'payments_count', count(distinct payment_ref)) into r from public.finance_ledger(p_from, p_to, p_method);
  r := r || jsonb_build_object(
    'refunds_processed', (select coalesce(sum(rf.amount), 0) from public.refunds rf where rf.status = 'processed' and (rf.processed_at at time zone tz)::date between p_from and p_to),
    'expenses', (select coalesce(sum(e.amount), 0) from public.expenses e where e.incurred_on between p_from and p_to),
    'orders_count', (select count(*) from public.orders o where o.status not in ('pending','cancelled') and (o.placed_at at time zone tz)::date between p_from and p_to),
    'outstanding_consultation_balances', (select coalesce(sum(b.balance_minor), 0) from public.appointment_balances b join public.appointments a on a.id = b.appointment_id where a.status in ('confirmed','balance_due')),
    'pending_payment_requests', (select count(*) from public.payments where status = 'pending'));
  return r;
end $$;

create or replace function public.finance_daily(p_from date, p_to date) returns table (day date, consultation bigint, product bigint, delivery bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_permission('finance.view');
  return query
  select d::date, coalesce(sum(l.amount) filter (where l.kind in ('consultation_deposit','consultation_balance','package')), 0)::bigint, coalesce(sum(l.amount) filter (where l.kind = 'product'), 0)::bigint, coalesce(sum(l.amount) filter (where l.kind = 'delivery'), 0)::bigint
  from generate_series(p_from, p_to, interval '1 day') d
  left join public.finance_ledger(p_from, p_to, null) l on (l.paid_at at time zone public.business_tz())::date = d::date
  group by d order by d;
end $$;

revoke execute on function public.purchase_package(uuid, uuid), public.create_package_payment(uuid), public.book_appointment_with_package(uuid, uuid, public.consultation_mode, timestamptz, text, text, jsonb) from public, anon;
grant execute on function public.purchase_package(uuid, uuid), public.create_package_payment(uuid), public.book_appointment_with_package(uuid, uuid, public.consultation_mode, timestamptz, text, text, jsonb) to authenticated, service_role;
