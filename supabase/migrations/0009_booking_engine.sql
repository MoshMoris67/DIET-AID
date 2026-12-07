-- Stage 2: availability search, atomic booking, payment lifecycle, cancellation/rescheduling, reminders.
insert into public.business_settings(key, value, description, is_public) values
 ('booking.min_notice_minutes','60','Earliest a slot can be booked, in minutes from now',false),
 ('booking.balance_due_hours','24','Hours before the appointment when an unpaid balance becomes "balance due"',true)
on conflict (key) do nothing;

create or replace function public.setting_num(k text, d numeric) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::numeric from public.business_settings where key = k), d) $$;
create or replace function public.business_tz() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select value #>> '{}' from public.business_settings where key = 'business.timezone'), 'Africa/Kampala') $$;

-- ---------- availability ----------
create or replace function public.get_available_slots(p_nutritionist uuid, p_service uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz) language plpgsql stable security definer set search_path = public as $$
declare tz text := public.business_tz(); dur int; notice interval := make_interval(mins => public.setting_num('booking.min_notice_minutes', 60)::int);
begin
  select duration_minutes into dur from public.consultation_services where id = p_service and active;
  if dur is null then return; end if;
  if not exists (select 1 from public.nutritionists n join public.user_profiles u on u.id = n.user_id and u.status = 'active' where n.id = p_nutritionist and n.is_listed) then return; end if;
  return query
  select s.st, s.st + make_interval(mins => dur)
  from public.nutritionist_availability a
  cross join lateral generate_series(
      ((p_date + a.start_time) at time zone tz),
      ((p_date + a.end_time) at time zone tz) - make_interval(mins => dur),
      make_interval(mins => a.slot_minutes)) as s(st)
  where a.nutritionist_id = p_nutritionist and a.active and a.weekday = extract(dow from p_date)::int
    and s.st >= now() + notice
    and not exists (select 1 from public.availability_exceptions e where e.nutritionist_id = p_nutritionist and tstzrange(e.starts_at, e.ends_at) && tstzrange(s.st, s.st + make_interval(mins => dur)))
    and not exists (select 1 from public.appointments ap where ap.nutritionist_id = p_nutritionist
        and ap.status in ('pending_payment','confirmed','balance_due','completed')
        and not (ap.status = 'pending_payment' and ap.hold_expires_at < now())
        and ap.period && tstzrange(s.st, s.st + make_interval(mins => dur)))
  order by s.st;
end $$;

create or replace function public.slot_is_free(p_nutritionist uuid, p_service uuid, p_start timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.get_available_slots(p_nutritionist, p_service, (p_start at time zone public.business_tz())::date) s where s.slot_start = p_start) $$;

create or replace function public.release_expired_holds() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.appointments set status = 'cancelled', cancelled_at = now(), cancel_reason = 'hold_expired'
   where status = 'pending_payment' and hold_expires_at < now();
  get diagnostics n = row_count; return n;
end $$;

-- ---------- notifications helper ----------
create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, kind, title, body, link, dedupe_key) values (p_user, p_kind, p_title, p_body, p_link, p_dedupe)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing $$;

-- ---------- booking ----------
create or replace function public.book_appointment(p_nutritionist uuid, p_service uuid, p_mode public.consultation_mode, p_starts_at timestamptz,
  p_contact_phone text default null, p_notes text default null, p_location jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); n record; svc record; cat record; pct numeric; price bigint; dep bigint; appt uuid;
begin
  if me is null or not exists (select 1 from public.customers where user_id = me) then raise exception 'Only customers can book' using errcode = '42501'; end if;
  if not exists (select 1 from public.nutrition_assessments where customer_id = me) then raise exception 'assessment_required'; end if;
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

-- Creates the payment intent + allocation for a deposit or balance. The amount is computed here, never sent by the browser.
create or replace function public.create_payment_for_appointment(p_appointment uuid, p_kind public.allocation_kind)
returns table (payment_id uuid, reference text, amount bigint, currency char(3)) language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; paid bigint; amt bigint; pid uuid; ref text;
begin
  select * into a from public.appointments where id = p_appointment;
  if not found or a.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
  select coalesce(sum(pa.amount), 0) into paid from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
    where pa.appointment_id = a.id and p.status in ('successful','partially_refunded') and pa.kind in ('consultation_deposit','consultation_balance');
  if p_kind = 'consultation_deposit' then
    if a.status <> 'pending_payment' or a.hold_expires_at < now() then raise exception 'hold_expired'; end if;
    amt := a.deposit_minor - paid;
  elsif p_kind = 'consultation_balance' then
    if a.status not in ('confirmed','balance_due') then raise exception 'not_payable'; end if;
    amt := a.price_minor - paid;
  else raise exception 'invalid kind'; end if;
  if amt <= 0 then raise exception 'nothing_due'; end if;
  insert into public.payments(customer_id, provider, amount, currency) values (me, 'pesapal', amt, a.currency) returning id, payments.reference into pid, ref;
  insert into public.payment_allocations(payment_id, kind, appointment_id, amount) values (pid, p_kind, a.id, amt);
  return query select pid, ref, amt, a.currency;
end $$;

-- ---------- payment result (SERVER/service_role only) ----------
create or replace function public.apply_payment_result(p_payment uuid, p_event_id text, p_state text, p_amount bigint, p_method text, p_provider_ref text, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare pay record; al record; ap record; ev_id bigint; meth public.payment_method; result text := 'applied'; other_paid boolean;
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
      for al in select * from public.payment_allocations where payment_id = pay.id and appointment_id is not null loop
        select * into ap from public.appointments where id = al.appointment_id for update;
        if al.kind = 'consultation_deposit' then
          select exists (select 1 from public.payment_allocations o join public.payments op on op.id = o.payment_id
                         where o.appointment_id = ap.id and o.kind = 'consultation_deposit' and op.status = 'successful' and op.id <> pay.id) into other_paid;
          if other_paid then
            insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Duplicate deposit received for the same appointment');
            result := 'duplicate_payment_refund_requested';
          elsif ap.status = 'pending_payment' then
            update public.appointments set status = 'confirmed', hold_expires_at = null where id = ap.id;
          elsif ap.status = 'cancelled' and ap.cancel_reason = 'hold_expired' then
            begin
              update public.appointments set status = 'confirmed', hold_expires_at = null, cancelled_at = null, cancel_reason = null where id = ap.id;
            exception when exclusion_violation then
              insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Payment arrived after the slot hold expired and the slot was taken');
              result := 'late_payment_slot_lost_refund_requested';
            end;
          else
            insert into public.refunds(payment_id, allocation_id, amount, reason) values (pay.id, al.id, al.amount, 'Payment received for an appointment that is no longer awaiting a deposit');
            result := 'unexpected_payment_refund_requested';
          end if;
          if result = 'applied' then
            insert into public.customer_assignments(nutritionist_id, customer_id) values (ap.nutritionist_id, ap.customer_id)
              on conflict (nutritionist_id, customer_id) do update set active = true;
            perform public.notify(ap.customer_id, 'booking_confirmed', 'Booking confirmed', 'Your deposit was received and your appointment ' || ap.reference || ' is confirmed.', '/account/appointments/' || ap.id, 'confirmed:' || ap.id);
            perform public.notify((select user_id from public.nutritionists where id = ap.nutritionist_id), 'new_booking', 'New confirmed booking', 'Appointment ' || ap.reference || ' has been booked.', '/nutritionist/appointments', 'booking:' || ap.id);
          end if;
        else  -- balance
          if ap.status = 'balance_due' and (select coalesce(sum(o.amount), 0) from public.payment_allocations o join public.payments op on op.id = o.payment_id
              where o.appointment_id = ap.id and op.status = 'successful' and o.kind in ('consultation_deposit','consultation_balance')) >= ap.price_minor then
            update public.appointments set status = 'confirmed' where id = ap.id;
          end if;
        end if;
      end loop;
      insert into public.receipts(payment_id, receipt_no) values (pay.id, 'RCT-' || to_char(now(), 'YYMM') || '-' || substr(replace(pay.id::text, '-', ''), 1, 8)) on conflict (payment_id) do nothing;
      perform public.notify(pay.customer_id, 'payment_success', 'Payment received', 'We received your payment ' || pay.reference || '. Your receipt is available.', '/account/payments', 'payment:' || pay.id);
    end if;
  end if;
  update public.payment_events set processed_at = now() where id = ev_id;
  return result;
end $$;

-- ---------- cancel / reschedule ----------
create or replace function public.cancel_appointment(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; admin boolean := public.has_permission('appointments.manage'); r record;
begin
  select * into a from public.appointments where id = p_id for update;
  if not found or (a.customer_id <> me and not admin) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if a.status not in ('pending_payment','confirmed','balance_due') then raise exception 'not_cancellable'; end if;
  if not admin and a.status <> 'pending_payment' and a.starts_at - now() < make_interval(hours => public.setting_num('booking.cancellation_window_hours', 24)::int) then
    raise exception 'cancellation_window_closed'; end if;
  update public.appointments set status = 'cancelled', cancelled_at = now(), cancelled_by = me, cancel_reason = coalesce(nullif(trim(p_reason), ''), 'Cancelled') where id = a.id;
  for r in select pa.id as alloc_id, pa.payment_id, pa.amount from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
           where pa.appointment_id = a.id and p.status = 'successful' and pa.kind in ('consultation_deposit','consultation_balance')
             and not exists (select 1 from public.refunds rf where rf.allocation_id = pa.id) loop
    insert into public.refunds(payment_id, allocation_id, amount, reason, requested_by) values (r.payment_id, r.alloc_id, r.amount, 'Appointment ' || a.reference || ' cancelled', me);
  end loop;
  perform public.notify(a.customer_id, 'cancellation', 'Appointment cancelled', 'Appointment ' || a.reference || ' was cancelled.', '/account/appointments/' || a.id, 'cancel:' || a.id);
  perform public.notify((select user_id from public.nutritionists where id = a.nutritionist_id), 'cancellation', 'Appointment cancelled', 'Appointment ' || a.reference || ' was cancelled.', '/nutritionist/appointments', 'cancel:' || a.id);
end $$;

create or replace function public.reschedule_appointment(p_id uuid, p_new_start timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; nid uuid; admin boolean := public.has_permission('appointments.manage');
begin
  select * into a from public.appointments where id = p_id for update;
  if not found or (a.customer_id <> me and not admin) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if a.status not in ('confirmed','balance_due') then raise exception 'not_reschedulable'; end if;
  if not admin and a.starts_at - now() < make_interval(hours => public.setting_num('booking.cancellation_window_hours', 24)::int) then raise exception 'cancellation_window_closed'; end if;
  update public.appointments set status = 'rescheduled' where id = a.id;           -- frees the old slot inside this transaction
  if not public.slot_is_free(a.nutritionist_id, a.service_id, p_new_start) then raise exception 'slot_taken'; end if;
  begin
    insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, currency,
        deposit_percent, deposit_minor, contact_phone, customer_notes, package_id, rescheduled_from_id)
    values (a.customer_id, a.nutritionist_id, a.category_id, a.service_id, a.mode, a.status, p_new_start, p_new_start + make_interval(mins => a.duration_minutes), a.duration_minutes, a.price_minor, a.currency,
        a.deposit_percent, a.deposit_minor, a.contact_phone, a.customer_notes, a.package_id, a.id) returning id into nid;
  exception when exclusion_violation then raise exception 'slot_taken'; end;
  insert into public.appointment_locations(appointment_id, predefined_location_id, name, address, directions, contact_details, instructions)
    select nid, predefined_location_id, name, address, directions, contact_details, instructions from public.appointment_locations where appointment_id = a.id;
  update public.payment_allocations set appointment_id = nid where appointment_id = a.id;   -- payments follow the booking
  perform public.notify(a.customer_id, 'rescheduled', 'Appointment rescheduled', 'Your appointment was moved to a new time.', '/account/appointments/' || nid, 'resched:' || nid);
  perform public.notify((select user_id from public.nutritionists where id = a.nutritionist_id), 'rescheduled', 'Appointment rescheduled', 'An appointment was moved to a new time.', '/nutritionist/appointments', 'resched:' || nid);
  return nid;
end $$;

-- ---------- scheduled maintenance (called by the cron endpoint with the service role) ----------
create or replace function public.run_booking_maintenance() returns jsonb language plpgsql security definer set search_path = public as $$
declare released int; due int := 0; reminded int := 0; a record;
begin
  released := public.release_expired_holds();
  for a in select ap.* from public.appointments ap
           left join lateral (select coalesce(sum(pa.amount), 0) paid from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
                              where pa.appointment_id = ap.id and p.status = 'successful' and pa.kind in ('consultation_deposit','consultation_balance')) x on true
           where ap.status = 'confirmed' and x.paid < ap.price_minor and ap.starts_at > now()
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

-- ---------- grants ----------
revoke execute on function public.apply_payment_result(uuid, text, text, bigint, text, text, jsonb), public.run_booking_maintenance(), public.release_expired_holds(), public.notify(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_payment_result(uuid, text, text, bigint, text, text, jsonb), public.run_booking_maintenance(), public.release_expired_holds(), public.notify(uuid, text, text, text, text, text) to service_role;
revoke execute on function public.book_appointment(uuid, uuid, public.consultation_mode, timestamptz, text, text, jsonb), public.create_payment_for_appointment(uuid, public.allocation_kind),
  public.cancel_appointment(uuid, text), public.reschedule_appointment(uuid, timestamptz) from public, anon;
grant execute on function public.book_appointment(uuid, uuid, public.consultation_mode, timestamptz, text, text, jsonb), public.create_payment_for_appointment(uuid, public.allocation_kind),
  public.cancel_appointment(uuid, text), public.reschedule_appointment(uuid, timestamptz) to authenticated, service_role;
grant execute on function public.get_available_slots(uuid, uuid, date) to anon, authenticated;
revoke execute on function public.slot_is_free(uuid, uuid, timestamptz), public.setting_num(text, numeric), public.business_tz() from public, anon;
grant execute on function public.slot_is_free(uuid, uuid, timestamptz), public.setting_num(text, numeric), public.business_tz() to authenticated, service_role;
grant select on public.nutritionist_availability to anon, authenticated;
