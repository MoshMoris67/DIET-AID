\set ON_ERROR_STOP on
-- fixtures
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');
select t.setid('prod', '40000000-0000-0000-0000-000000000001');
insert into public.inventory_movements(product_id, movement_type, quantity) values (t.id('prod'), 'stock_received', 20);
select t.setid('stock0', stock_on_hand::text) from public.products where id = t.id('prod');
insert into public.delivery_zones(id, name) values ('70000000-0000-0000-0000-000000000001', 'Kampala Central'), ('70000000-0000-0000-0000-000000000002', 'Closed Zone');
update public.delivery_zones set active = false where id = '70000000-0000-0000-0000-000000000002';
insert into public.delivery_zone_locations(zone_id, location_name) values ('70000000-0000-0000-0000-000000000001', 'Kampala'), ('70000000-0000-0000-0000-000000000002', 'Gulu');
insert into public.delivery_rates(zone_id, charge, effective_from) values ('70000000-0000-0000-0000-000000000001', 4000, now() - interval '10 days'), ('70000000-0000-0000-0000-000000000001', 5000, now() - interval '1 day'), ('70000000-0000-0000-0000-000000000002', 9000, now() - interval '1 day');

-- 1. delivery quotes (public)
set role anon;
select t.assert((select charge from public.quote_delivery('  kampala ')) = 5000, 'quote is case-insensitive and uses the latest active rate');
select t.assert((select count(*) from public.quote_delivery('Gulu')) = 0, 'disabled zones are not served');
select t.assert((select count(*) from public.quote_delivery('Mars')) = 0, 'unknown location is not served');
reset role;

-- 2. placing orders
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('o1', public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 1), jsonb_build_object('product_id', t.id('prod'), 'quantity', 1)), 'delivery', 'Kampala', 'Plot 1, Kampala Rd', '+256700000001')::text);
select t.assert((select subtotal from public.orders where id = t.id('o1')) = 20000 and (select delivery_fee from public.orders where id = t.id('o1')) = 5000 and (select total from public.orders where id = t.id('o1')) = 25000, 'server computes subtotal (duplicate lines merged) + delivery fee + total');
select t.assert((select count(*) from public.order_items where order_id = t.id('o1')) = 1 and (select quantity from public.order_items where order_id = t.id('o1')) = 2, 'order lines snapshot prices');
select t.throws($$select public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 100)), 'collection')$$, 'cannot order more than stock', 'P0001');
select t.throws($$select public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 1)), 'delivery', 'Mars', 'x', '+256')$$, 'unserved location refused');
select t.throws($$select public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 1)), 'delivery', 'Kampala', null, null)$$, 'delivery needs address and phone');
select t.setid('o2', public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 1)), 'collection')::text);
select t.assert((select delivery_fee from public.orders where id = t.id('o2')) = 0, 'collection has no delivery fee');
select t.throws($$update public.orders set status = 'delivered'$$, 'customers cannot edit orders directly', '42501');
reset role;

-- 3. combined checkout: deposit + products + delivery in ONE payment, allocated separately
insert into public.appointments(id, customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor, hold_expires_at)
select '80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'pending_payment', now() + interval '40 days', now() + interval '40 days 45 minutes', 45, 100000, 50, 50000, now() + interval '15 minutes' from public.nutritionists n where n.id = t.id('n');
select t.setid('ap', '80000000-0000-0000-0000-000000000001');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select * from public.create_checkout_payment(t.id('o1'), null)$$, 'another customer cannot pay my order', '42501');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('pay', (select payment_id::text from public.create_checkout_payment(t.id('o1'), t.id('ap'))));
reset role;
select t.assert((select amount from public.payments where id = t.id('pay')) = 75000, 'payment = deposit 50,000 + products 20,000 + delivery 5,000');
select t.assert((select count(*) from public.payment_allocations where payment_id = t.id('pay')) = 3 and (select amount from public.payment_allocations where payment_id = t.id('pay') and kind = 'product') = 20000 and (select amount from public.payment_allocations where payment_id = t.id('pay') and kind = 'delivery') = 5000 and (select amount from public.payment_allocations where payment_id = t.id('pay') and kind = 'consultation_deposit') = 50000, 'each amount is allocated to its own obligation');
-- a pending request is not revenue
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.assert((public.finance_summary(current_date - 1, current_date + 1) ->> 'product_revenue')::bigint = 0, 'pending payments are not counted as revenue'); reset role;

-- 4. verified payment: order confirmed, stock deducted once, consultation confirmed
select t.assert(public.apply_payment_result(t.id('pay'), 'cmb:ok', 'successful', 75000, 'MTNMobileMoney', 'cmb', '{}') = 'applied', 'combined payment applied');
select t.assert((select status from public.orders where id = t.id('o1')) = 'confirmed' and (select status from public.appointments where id = t.id('ap')) = 'confirmed', 'order and consultation both confirmed');
select t.assert((select stock_on_hand from public.products where id = t.id('prod')) = (select v::int from t.ids where k = 'stock0') - 2, 'stock deducted exactly once for the paid order');
select t.assert(public.apply_payment_result(t.id('pay'), 'cmb:ok', 'successful', 75000, 'MTNMobileMoney', 'cmb', '{}') = 'duplicate' and public.apply_payment_result(t.id('pay'), 'cmb:ok2', 'successful', 75000, 'MTNMobileMoney', 'cmb', '{}') = 'already_processed', 'replayed callbacks never deduct stock again');
select t.assert((select stock_on_hand from public.products where id = t.id('prod')) = (select v::int from t.ids where k = 'stock0') - 2, 'stock unchanged after replays');
select t.assert((select count(*) from public.notifications where kind = 'new_order') >= 1, 'staff notified of a new paid order');
select t.assert((select count(*) from public.order_status_history where order_id = t.id('o1')) = 2, 'order history: pending -> confirmed');

-- 5. stock shortfall at confirmation time (two buyers, not enough for both)
update public.products set low_stock_threshold = 1 where id = t.id('prod');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('big1', public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', (select stock_on_hand - 1 from public.products where id = t.id('prod')))), 'collection')::text);
select t.setid('pbig1', (select payment_id::text from public.create_checkout_payment(t.id('big1'), null))); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('big2', public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', (select stock_on_hand - 1 from public.products where id = t.id('prod')))), 'collection')::text);
select t.setid('pbig2', (select payment_id::text from public.create_checkout_payment(t.id('big2'), null))); reset role;
select t.assert(public.apply_payment_result(t.id('pbig1'), 'big1:ok', 'successful', (select amount from public.payments where id = t.id('pbig1')), '', 'b1', '{}') = 'applied', 'first buyer confirmed');
select t.assert(public.apply_payment_result(t.id('pbig2'), 'big2:ok', 'successful', (select amount from public.payments where id = t.id('pbig2')), '', 'b2', '{}') = 'order_stock_shortfall_refund_requested', 'second buyer: money received but stock gone -> flagged');
select t.assert((select status from public.orders where id = t.id('big2')) = 'pending' and (select count(*) from public.refunds where payment_id = t.id('pbig2') and status = 'requested') = 1, 'shortfall order not confirmed; refund requested');
select t.assert((select stock_on_hand from public.products where id = t.id('prod')) >= 0, 'stock never negative');

-- 6. order management (operations admin has orders.manage)
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.set_order_status(t.id('o1'), 'processing')$$, 'customers cannot change order status', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select public.set_order_status(t.id('o1'), 'processing', 'packing'); select public.set_order_status(t.id('o1'), 'dispatched', 'rider on the way'); select public.set_order_status(t.id('o1'), 'delivered');
select t.throws($$select public.set_order_status(t.id('o1'), 'processing')$$, 'cannot move a delivered order backwards');
select t.assert((select count(*) from public.order_status_history where order_id = t.id('o1')) = 5, 'every status change is recorded');
reset role;
select t.assert((select count(*) from public.notifications where kind = 'order_status' and user_id = '00000000-0000-0000-0000-0000000000c1') >= 3, 'customer notified on each update');
-- cancel a paid order: stock returns, refund requested once
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert((select stock_on_hand from public.products where id = t.id('prod')) = 1, 'stock before cancel');
select public.set_order_status(t.id('big1'), 'cancelled', 'customer request'); reset role;
select t.assert((select stock_on_hand from public.products where id = t.id('prod')) > 1 and (select count(*) from public.refunds where payment_id = t.id('pbig1')) = 1, 'cancelled paid order returns stock and raises a refund request');
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.set_order_status(t.id('o2'), 'dispatched')$$, 'a collection order cannot be dispatched'); reset role;

-- 7. delivery fee override + customer cancel
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('o3', public.place_order(jsonb_build_array(jsonb_build_object('product_id', t.id('prod'), 'quantity', 1)), 'delivery', 'Kampala', 'Ntinda', '+256700000002')::text); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select public.override_delivery_fee(t.id('o3'), 2000, 'loyal customer');
select t.assert((select delivery_fee from public.orders where id = t.id('o3')) = 2000 and (select delivery_fee_overridden_by from public.orders where id = t.id('o3')) is not null, 'authorised override recorded');
select t.throws($$select public.override_delivery_fee(t.id('o1'), 0, 'x')$$, 'cannot override a fee on a paid order'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select public.cancel_my_order(t.id('o3'));
select t.throws($$select public.cancel_my_order(t.id('big1'))$$, 'customer can cancel only their own order', '42501'); reset role;

-- 8. finance
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.finance_summary(current_date - 1, current_date + 1)$$, 'operations admin without finance.view is refused', '42501');
select t.throws($$select * from public.finance_ledger(current_date - 1, current_date + 1)$$, 'ledger also protected', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.assert((public.finance_summary(current_date - 1, current_date + 1) ->> 'product_revenue')::bigint >= 20000 and (public.finance_summary(current_date - 1, current_date + 1) ->> 'delivery_revenue')::bigint = 5000, 'product and delivery revenue are reported separately');
select t.assert((select count(*) from public.finance_ledger(current_date - 1, current_date + 1, 'mtn_mobile_money') where kind = 'product') = 1, 'method filter works');
select t.assert((select count(*) from public.finance_daily(current_date - 3, current_date)) = 4, 'daily series has one row per day');
select t.assert((public.dashboard_series(30)) ? 'revenue_by_day' and (public.dashboard_series(30)) ? 'customer_growth', 'dashboard series computed from records');
select t.assert((public.admin_overview()) ? 'consultation_revenue_month', 'overview includes revenue');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.dashboard_series(30)$$, 'customers cannot read dashboards', '42501'); reset role;
-- 9. maintenance closes stale unpaid orders
update public.orders set placed_at = now() - interval '3 days' where id = t.id('o2');
select public.run_booking_maintenance();
select t.assert((select status from public.orders where id = t.id('o2')) = 'cancelled', 'stale unpaid order closed by maintenance');
select 'COMMERCE TESTS OK';
