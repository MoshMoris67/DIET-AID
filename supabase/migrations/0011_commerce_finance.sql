-- Stage 4: delivery quotes, orders, combined checkout allocation, stock-safe fulfilment, finance reporting.

create or replace function public.notify_permission(p_perm text, p_kind text, p_title text, p_body text, p_link text, p_dedupe text) returns void
language plpgsql security definer set search_path = public as $$
declare u record;
begin
  for u in select distinct ur.user_id from public.user_roles ur
           where ur.role_key = 'super_admin' or exists (select 1 from public.role_permissions rp where rp.role_key = ur.role_key and rp.permission_key = p_perm) loop
    perform public.notify(u.user_id, p_kind, p_title, p_body, p_link, p_dedupe);
  end loop;
end $$;

-- ---------- delivery quote ----------
create or replace function public.quote_delivery(p_location text)
returns table (zone_id uuid, zone_name text, charge bigint, currency char(3)) language sql stable security definer set search_path = public as $$
  select z.id, z.name, r.charge, r.currency
  from public.delivery_zone_locations l
  join public.delivery_zones z on z.id = l.zone_id and z.active
  join lateral (select * from public.delivery_rates dr where dr.zone_id = z.id and dr.active and dr.effective_from <= now() order by dr.effective_from desc limit 1) r on true
  where lower(l.location_name) = lower(trim(p_location)) limit 1 $$;

-- ---------- place an order (prices, stock and delivery fee are computed here, never by the browser) ----------
create or replace function public.place_order(p_items jsonb, p_fulfilment public.fulfilment_type, p_location text default null, p_address text default null, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); it record; prod record; sub bigint := 0; fee bigint := 0; zid uuid; q record; oid uuid; cur char(3) := 'UGX';
begin
  if me is null or not exists (select 1 from public.customers where user_id = me) then raise exception 'Only customers can place orders' using errcode = '42501'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if p_fulfilment = 'delivery' then
    if coalesce(trim(p_location), '') = '' or coalesce(trim(p_address), '') = '' or coalesce(trim(p_phone), '') = '' then raise exception 'delivery_details_required'; end if;
    select * into q from public.quote_delivery(p_location);
    if not found then raise exception 'location_not_served'; end if;
    zid := q.zone_id; fee := q.charge;
  end if;
  for it in select (e ->> 'product_id')::uuid as pid, sum((e ->> 'quantity')::int) as qty from jsonb_array_elements(p_items) e group by 1 loop
    if it.qty < 1 or it.qty > 100 then raise exception 'invalid_quantity'; end if;
    select * into prod from public.products where id = it.pid and status = 'active';
    if not found then raise exception 'product_unavailable'; end if;
    if prod.stock_on_hand < it.qty then raise exception 'insufficient_stock: %', prod.name; end if;
    sub := sub + prod.price * it.qty; cur := prod.currency;
  end loop;
  insert into public.orders(customer_id, fulfilment, delivery_zone_id, delivery_location, delivery_address, delivery_phone, subtotal, delivery_fee, currency)
  values (me, p_fulfilment, zid, nullif(trim(p_location), ''), nullif(trim(p_address), ''), nullif(trim(p_phone), ''), sub, fee, cur) returning id into oid;
  insert into public.order_items(order_id, product_id, product_name, unit_price, quantity)
    select oid, p.id, p.name, p.price, g.qty from (select (e ->> 'product_id')::uuid pid, sum((e ->> 'quantity')::int)::int qty from jsonb_array_elements(p_items) e group by 1) g join public.products p on p.id = g.pid;
  insert into public.order_status_history(order_id, status, note, changed_by) values (oid, 'pending', 'Order placed', me);
  return oid;
end $$;

-- ---------- ONE payment, many obligations: deposit + products + delivery stay separately allocated ----------
create or replace function public.create_checkout_payment(p_order uuid default null, p_appointment uuid default null)
returns table (payment_id uuid, reference text, amount bigint, currency char(3), deposit bigint, products bigint, delivery bigint)
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; o record; dep bigint := 0; prod bigint := 0; del bigint := 0; total bigint; pid uuid; ref text; cur char(3) := 'UGX'; it record;
begin
  if me is null then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_order is null and p_appointment is null then raise exception 'nothing_due'; end if;
  if p_appointment is not null then
    select * into a from public.appointments where id = p_appointment;
    if not found or a.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
    if a.status <> 'pending_payment' or a.hold_expires_at < now() then raise exception 'hold_expired'; end if;
    dep := a.deposit_minor; cur := a.currency;
  end if;
  if p_order is not null then
    select * into o from public.orders where id = p_order;
    if not found or o.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
    if o.status <> 'pending' then raise exception 'order_not_payable'; end if;
    for it in select oi.product_name, oi.quantity, p.stock_on_hand from public.order_items oi join public.products p on p.id = oi.product_id loop
      if it.stock_on_hand < it.quantity then raise exception 'insufficient_stock: %', it.product_name; end if;
    end loop;
    prod := o.subtotal; del := o.delivery_fee; cur := o.currency;
  end if;
  total := dep + prod + del;
  if total <= 0 then raise exception 'nothing_due'; end if;
  insert into public.payments(customer_id, provider, amount, currency) values (me, 'pesapal', total, cur) returning id, payments.reference into pid, ref;
  if dep > 0 then insert into public.payment_allocations(payment_id, kind, appointment_id, amount) values (pid, 'consultation_deposit', p_appointment, dep); end if;
  if prod > 0 then insert into public.payment_allocations(payment_id, kind, order_id, amount) values (pid, 'product', p_order, prod); end if;
  if del > 0 then insert into public.payment_allocations(payment_id, kind, order_id, amount) values (pid, 'delivery', p_order, del); end if;
  return query select pid, ref, total, cur, dep, prod, del;
end $$;

-- ---------- payment result: extended with orders, stock deduction and shortfall handling ----------
create or replace function public.apply_payment_result(p_payment uuid, p_event_id text, p_state text, p_amount bigint, p_method text, p_provider_ref text, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare pay record; al record; ap record; od record; ord record; it record; ev_id bigint; meth public.payment_method; result text := 'applied'; other_paid boolean;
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
      insert into public.receipts(payment_id, receipt_no) values (pay.id, 'RCT-' || to_char(now(), 'YYMM') || '-' || substr(replace(pay.id::text, '-', ''), 1, 8)) on conflict (payment_id) do nothing;
      perform public.notify(pay.customer_id, 'payment_success', 'Payment received', 'We received your payment ' || pay.reference || '. Your receipt is available.', '/account/payments', 'payment:' || pay.id);
    end if;
  end if;
  update public.payment_events set processed_at = now() where id = ev_id;
  return result;
end $$;

-- ---------- order lifecycle ----------
create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o record; it record; r record; ok boolean;
begin
  perform public.require_permission('orders.manage');
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  ok := (o.status, p_status) in (('confirmed','processing'),('processing','dispatched'),('dispatched','delivered'),('confirmed','dispatched'),
        ('pending','cancelled'),('confirmed','cancelled'),('processing','cancelled'),('cancelled','refunded'),('delivered','refunded'));
  if o.fulfilment = 'collection' and p_status = 'dispatched' then ok := false; end if;
  if not ok then raise exception 'invalid_transition'; end if;
  if p_status = 'cancelled' and o.status in ('confirmed','processing') then
    for it in select * from public.order_items where order_id = o.id loop
      insert into public.inventory_movements(product_id, movement_type, quantity, order_item_id, note, created_by) values (it.product_id, 'return', it.quantity, null, 'Cancelled order ' || o.order_no, auth.uid());
    end loop;
    for r in select pa.id aid, pa.payment_id, pa.amount from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
             where pa.order_id = o.id and p.status = 'successful' and not exists (select 1 from public.refunds rf where rf.allocation_id = pa.id) loop
      insert into public.refunds(payment_id, allocation_id, amount, reason, requested_by) values (r.payment_id, r.aid, r.amount, 'Order ' || o.order_no || ' cancelled', auth.uid());
    end loop;
  end if;
  update public.orders set status = p_status, tracking_note = coalesce(nullif(trim(p_note), ''), tracking_note) where id = o.id;
  insert into public.order_status_history(order_id, status, note, changed_by) values (o.id, p_status, nullif(trim(p_note), ''), auth.uid());
  perform public.notify(o.customer_id, 'order_status', 'Order ' || p_status::text, 'Order ' || o.order_no || ' is now ' || p_status::text || '.', '/account/orders/' || o.id, 'orderstatus:' || o.id || ':' || p_status::text);
end $$;

create or replace function public.cancel_my_order(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); o record;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.customer_id <> me then raise exception 'Not authorised' using errcode = '42501'; end if;
  if o.status <> 'pending' then raise exception 'order_not_cancellable'; end if;
  update public.orders set status = 'cancelled' where id = o.id;
  insert into public.order_status_history(order_id, status, note, changed_by) values (o.id, 'cancelled', 'Cancelled by customer before payment', me);
end $$;

create or replace function public.override_delivery_fee(p_order uuid, p_fee bigint, p_reason text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_permission('deliveries.manage');
  if p_fee < 0 or coalesce(trim(p_reason), '') = '' then raise exception 'invalid_override'; end if;
  update public.orders set delivery_fee = p_fee, delivery_fee_overridden_by = auth.uid() where id = p_order and status = 'pending' and fulfilment = 'delivery';
  if not found then raise exception 'not_overridable'; end if;
  insert into public.order_status_history(order_id, status, note, changed_by) select id, status, 'Delivery fee overridden to ' || p_fee || ': ' || p_reason, auth.uid() from public.orders where id = p_order;
end $$;

revoke update on public.orders from authenticated;   -- status changes only via set_order_status (history + stock + refunds)

-- ---------- finance (all figures from verified payments; pending is never revenue) ----------
create or replace function public.finance_ledger(p_from date, p_to date, p_method text default null)
returns table (paid_at timestamptz, payment_ref text, method text, kind text, amount bigint, currency char(3), customer_name text, related text)
language plpgsql stable security definer set search_path = public as $$
declare tz text := public.business_tz();
begin
  perform public.require_permission('finance.view');
  return query
  select p.paid_at, p.reference, p.method::text, pa.kind::text, pa.amount, p.currency, up.full_name,
         coalesce(a.reference, o.order_no)
  from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
  left join public.appointments a on a.id = pa.appointment_id left join public.orders o on o.id = pa.order_id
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
    'consultation_revenue', coalesce(sum(amount) filter (where kind in ('consultation_deposit','consultation_balance')), 0),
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
  select d::date, coalesce(sum(l.amount) filter (where l.kind in ('consultation_deposit','consultation_balance')), 0)::bigint, coalesce(sum(l.amount) filter (where l.kind = 'product'), 0)::bigint, coalesce(sum(l.amount) filter (where l.kind = 'delivery'), 0)::bigint
  from generate_series(p_from, p_to, interval '1 day') d
  left join public.finance_ledger(p_from, p_to, null) l on (l.paid_at at time zone public.business_tz())::date = d::date
  group by d order by d;
end $$;

create or replace function public.dashboard_series(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare tz text := public.business_tz(); today date := (now() at time zone public.business_tz())::date; frm date; r jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  p_days := least(greatest(coalesce(p_days, 30), 7), 365); frm := today - (p_days - 1);
  if public.has_permission('finance.view') then
    r := r || jsonb_build_object('revenue_by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'consultation', consultation, 'product', product, 'delivery', delivery) order by day), '[]') from public.finance_daily(frm, today)));
    r := r || jsonb_build_object('category_performance', (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'revenue', x.rev, 'appointments', x.n) order by c.sort_order), '[]')
        from public.nutritionist_categories c left join lateral (
          select coalesce(sum(pa.amount), 0) rev, count(distinct a.id) n from public.appointments a
          left join public.payment_allocations pa on pa.appointment_id = a.id and pa.kind in ('consultation_deposit','consultation_balance') and exists (select 1 from public.payments p where p.id = pa.payment_id and p.status in ('successful','partially_refunded','refunded') and (p.paid_at at time zone tz)::date >= frm)
          where a.category_id = c.id and a.status in ('confirmed','balance_due','completed') and (a.starts_at at time zone tz)::date >= frm) x on true));
    r := r || jsonb_build_object('nutritionist_performance', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'completed', t.done, 'booked', t.booked) order by t.done desc), '[]') from (
        select up.full_name name, count(*) filter (where a.status = 'completed') done, count(*) filter (where a.status in ('confirmed','balance_due','completed')) booked
        from public.nutritionists n join public.user_profiles up on up.id = n.user_id left join public.appointments a on a.nutritionist_id = n.id and (a.starts_at at time zone tz)::date >= frm group by up.full_name) t));
    r := r || jsonb_build_object('top_products', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'units', t.units, 'revenue', t.rev) order by t.rev desc), '[]') from (
        select oi.product_name name, sum(oi.quantity) units, sum(oi.line_total) rev from public.order_items oi join public.orders o on o.id = oi.order_id
        where o.status not in ('pending','cancelled') and (o.placed_at at time zone tz)::date >= frm group by oi.product_name order by sum(oi.line_total) desc limit 8) t));
  end if;
  if public.has_permission('appointments.manage') then
    r := r || jsonb_build_object('appointments_by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'count', coalesce(x.n, 0)) order by d), '[]')
        from generate_series(frm, today + 14, interval '1 day') d left join (select (starts_at at time zone tz)::date dd, count(*) n from public.appointments where status in ('confirmed','balance_due','completed') group by 1) x on x.dd = d::date));
  end if;
  if public.has_permission('customers.view') then
    r := r || jsonb_build_object('customer_growth', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'new', coalesce(x.n, 0)) order by m), '[]')
        from generate_series(date_trunc('month', today - 150)::date, date_trunc('month', today)::date, interval '1 month') m left join (select date_trunc('month', created_at at time zone tz)::date mm, count(*) n from public.customers group by 1) x on x.mm = m::date));
  end if;
  return r;
end $$;

-- extend the overview with real financial/order figures
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}'::jsonb; tz text := public.business_tz(); mstart date := date_trunc('month', now() at time zone public.business_tz())::date; s jsonb;
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  if public.has_permission('customers.view') then r := r || jsonb_build_object('customers', (select count(*) from public.customers)); end if;
  if public.has_permission('nutritionists.manage') then r := r || jsonb_build_object('active_nutritionists', (select count(*) from public.nutritionists n join public.user_profiles p on p.id = n.user_id where p.status = 'active')); end if;
  if public.has_permission('appointments.manage') then
    r := r || jsonb_build_object('appointments_today', (select count(*) from public.appointments where status in ('confirmed','balance_due') and (starts_at at time zone tz)::date = (now() at time zone tz)::date),
                                 'appointments_upcoming', (select count(*) from public.appointments where status in ('confirmed','balance_due') and starts_at > now()),
                                 'completed_consultations', (select count(*) from public.appointments where status = 'completed'));
  end if;
  if public.has_permission('reports.approve') then r := r || jsonb_build_object('reports_pending', (select count(*) from public.consultation_reports where status = 'submitted')); end if;
  if public.has_permission('inventory.manage') then r := r || jsonb_build_object('low_stock', (select count(*) from public.low_stock_products)); end if;
  if public.has_permission('orders.manage') then r := r || jsonb_build_object('orders_total', (select count(*) from public.orders where status not in ('pending','cancelled')), 'orders_open', (select count(*) from public.orders where status in ('confirmed','processing','dispatched'))); end if;
  if public.has_permission('finance.view') then
    s := public.finance_summary(mstart, (now() at time zone tz)::date, null);
    r := r || jsonb_build_object('consultation_revenue_month', s -> 'consultation_revenue', 'product_revenue_month', s -> 'product_revenue', 'outstanding_balances', s -> 'outstanding_consultation_balances');
  end if;
  return r;
end $$;

-- housekeeping: unpaid orders hold no stock, so simply close stale ones
create or replace function public.close_stale_orders() returns int language plpgsql security definer set search_path = public as $$
declare n int; o record;
begin
  n := 0;
  for o in select id from public.orders where status = 'pending' and placed_at < now() - interval '48 hours' loop
    update public.orders set status = 'cancelled' where id = o.id;
    insert into public.order_status_history(order_id, status, note) values (o.id, 'cancelled', 'Closed automatically: unpaid for 48 hours'); n := n + 1;
  end loop;
  return n;
end $$;
alter function public.run_booking_maintenance() rename to run_booking_maintenance_v1;
create or replace function public.run_booking_maintenance() returns jsonb language plpgsql security definer set search_path = public as $$
declare base jsonb; closed int;
begin
  base := public.run_booking_maintenance_v1(); closed := public.close_stale_orders();
  return base || jsonb_build_object('stale_orders_closed', closed);
end $$;

-- ---------- grants ----------
revoke execute on function public.notify_permission(text, text, text, text, text, text), public.close_stale_orders(), public.run_booking_maintenance(), public.run_booking_maintenance_v1() from public, anon, authenticated;
grant execute on function public.notify_permission(text, text, text, text, text, text), public.close_stale_orders(), public.run_booking_maintenance(), public.run_booking_maintenance_v1() to service_role;
grant execute on function public.quote_delivery(text) to anon, authenticated, service_role;
revoke execute on function public.place_order(jsonb, public.fulfilment_type, text, text, text), public.create_checkout_payment(uuid, uuid), public.cancel_my_order(uuid), public.set_order_status(uuid, public.order_status, text),
  public.override_delivery_fee(uuid, bigint, text), public.finance_ledger(date, date, text), public.finance_summary(date, date, text), public.finance_daily(date, date), public.dashboard_series(int) from public, anon;
grant execute on function public.place_order(jsonb, public.fulfilment_type, text, text, text), public.create_checkout_payment(uuid, uuid), public.cancel_my_order(uuid), public.set_order_status(uuid, public.order_status, text),
  public.override_delivery_fee(uuid, bigint, text), public.finance_ledger(date, date, text), public.finance_summary(date, date, text), public.finance_daily(date, date), public.dashboard_series(int) to authenticated, service_role;
