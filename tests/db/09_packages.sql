\set ON_ERROR_STOP on
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');
update public.nutritionist_categories set consultation_fee = 100000 where key = 'premium';
update public.nutritionists set consultation_modes = '{online_video,telephone,physical}' where id = t.id('n');
select t.setid('pkg', id::text) from public.consultation_packages limit 1;
create function t.pday(n int, hhmm text) returns timestamptz language sql stable as $$ select ((current_date + n) + hhmm::time) at time zone 'Africa/Kampala' $$; grant execute on function t.pday(int, text) to public;

-- 1. purchase (c1: no discount; c2: 10% discount)
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('cp1', public.purchase_package(t.id('pkg'), t.id('n'))::text);
select t.assert((select price_minor from public.customer_packages where id = t.id('cp1')) = 400000 and (select sessions_total from public.customer_packages where id = t.id('cp1')) = 4 and (select status from public.customer_packages where id = t.id('cp1')) = 'pending_payment', 'package price = fee x sessions, starts pending');
select t.assert(public.purchase_package(t.id('pkg'), t.id('n')) = t.id('cp1'), 'repeat purchase reuses the pending one');
select t.throws($$select public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(35, '10:00'))$$, 'cannot book from an unpaid package'); reset role;
update public.consultation_packages set discount_percent = 10, expiry_days = 30 where id = t.id('pkg');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('cp2', public.purchase_package(t.id('pkg'), t.id('n'))::text);
select t.assert((select price_minor from public.customer_packages where id = t.id('cp2')) = 360000, 'admin-configured discount applied (10% off 400,000)');
select t.throws($$select * from public.create_package_payment(t.id('cp1'))$$, 'another customer cannot pay for my package', '42501'); reset role;
update public.consultation_packages set discount_percent = 0, expiry_days = null where id = t.id('pkg');

-- 2. payment: allocation, mismatch, duplicate handling
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('payA', (select payment_id::text from public.create_package_payment(t.id('cp1'))));
select t.setid('payB', (select payment_id::text from public.create_package_payment(t.id('cp1')))); reset role;
select t.assert((select kind::text from public.payment_allocations where payment_id = t.id('payA')) = 'package' and (select amount from public.payments where id = t.id('payA')) = 400000, 'payment allocated to the package');
select t.assert(public.apply_payment_result(t.id('payA'), 'pk:bad', 'successful', 399999, '', 'pk', '{}') = 'amount_mismatch', 'wrong amount refused');
select t.assert((select status from public.customer_packages where id = t.id('cp1')) = 'pending_payment', 'still pending after mismatch');
select t.assert(public.apply_payment_result(t.id('payA'), 'pk:ok', 'successful', 400000, 'MTNMobileMoney', 'pk', '{}') = 'applied', 'verified payment applied');
select t.assert((select status from public.customer_packages where id = t.id('cp1')) = 'active' and (select expires_at from public.customer_packages where id = t.id('cp1')) is null, 'package active; no expiry when none configured');
select t.assert(public.apply_payment_result(t.id('payA'), 'pk:ok', 'successful', 400000, '', 'pk', '{}') = 'duplicate', 'replayed callback ignored');
select t.setid('resB', public.apply_payment_result(t.id('payB'), 'pk:ok2', 'successful', 400000, '', 'pk2', '{}'));
select t.assert((select v from t.ids where k = 'resB') = 'duplicate_package_payment_refund_requested' and (select count(*) from public.refunds where payment_id = t.id('payB') and status = 'requested') = 1, 'a second payment for the same package is refunded, not double-credited (got ' || (select v from t.ids where k = 'resB') || ', refunds=' || (select count(*) from public.refunds where payment_id = t.id('payB')) || ')');
select t.assert((select count(*) from public.notifications where dedupe_key = 'package:' || t.id('cp1')) = 1, 'one activation notification');
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.assert((public.finance_summary(current_date - 1, current_date + 1) ->> 'package_revenue')::bigint >= 800000 and (public.finance_summary(current_date - 1, current_date + 1) ->> 'consultation_revenue')::bigint >= 800000, 'package revenue counted (and inside consultation revenue)'); reset role;

-- 3. booking sessions from the package
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('s1', public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(35, '10:00'))::text);
select t.assert((select status from public.appointments where id = t.id('s1')) = 'confirmed' and (select price_minor from public.appointments where id = t.id('s1')) = 100000 and (select package_id from public.appointments where id = t.id('s1')) = t.id('cp1'), 'package session is confirmed instantly at the per-session value');
select t.assert((select sessions_used from public.customer_packages where id = t.id('cp1')) = 1, 'sessions used = 1');
select t.assert((select balance_minor from public.appointment_balances where appointment_id = t.id('s1')) = 0 and (select paid_minor from public.appointment_balances where appointment_id = t.id('s1')) = 100000, 'package session shows no outstanding balance');
select t.throws($$select public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(35, '10:15'))$$, 'overlapping package booking refused');
select t.setid('s2', public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'telephone', t.pday(42, '10:00'), '+256700000001')::text);
select t.setid('s3', public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(49, '10:00'))::text);
select t.setid('s4', public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(56, '10:00'))::text);
select t.throws($$select public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(63, '10:00'))$$, 'fifth session refused: package exhausted');
select t.assert((select sessions_used from public.customer_packages where id = t.id('cp1')) = 4, 'remaining = 0');
select public.cancel_appointment(t.id('s4'), 'changed plans');
select t.assert((select sessions_used from public.customer_packages where id = t.id('cp1')) = 3, 'cancelling returns the session'); reset role;
select t.assert((select count(*) from public.refunds where payment_id = t.id('payA')) = 0, 'cancelling a package session creates no refund (the session is simply returned)');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('s4b', public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(56, '11:00'))::text);
select t.as_user('00000000-0000-0000-0000-0000000000c2'); select t.throws($$select public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(70, '10:00'))$$, 'another customer cannot use my package', '42501'); reset role;

-- 4. package sessions are treated as fully paid by video access and maintenance
update public.appointments set status = 'cancelled' where status in ('confirmed','balance_due') and starts_at > now() - interval '1 hour' and starts_at < now() + interval '1 day';
update public.customer_packages set sessions_total = 5 where id = t.id('cp1');
insert into public.appointments(id, customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor, package_id)
select '92000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'confirmed', now() + interval '5 minutes', now() + interval '50 minutes', 45, 100000, 100, 100000, t.id('cp1') from public.nutritionists n where n.id = t.id('n');
select t.assert(t.va('00000000-0000-0000-0000-0000000000c1', '92000000-0000-0000-0000-000000000002') = 'true:ok:customer', 'customer joins a package session with no balance owed') ;
select public.run_booking_maintenance();
select t.assert((select status from public.appointments where id = '92000000-0000-0000-0000-000000000002') = 'confirmed', 'maintenance never flags a package session as balance due');

-- 5. expiry
update public.customer_packages set expires_at = now() - interval '1 minute' where id = t.id('cp1');
select public.run_booking_maintenance();
select t.assert((select status from public.customer_packages where id = t.id('cp1')) = 'expired', 'maintenance expires an overdue package');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.book_appointment_with_package(t.id('cp1'), t.id('svc'), 'online_video', t.pday(77, '10:00'))$$, 'cannot book from an expired package'); reset role;

-- 6. configured expiry applied on activation; completion
update public.consultation_packages set expiry_days = 30 where id = t.id('pkg');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('payC', (select payment_id::text from public.create_package_payment(t.id('cp2')))); reset role;
select t.setid('resC', public.apply_payment_result(t.id('payC'), 'pk:c', 'successful', 360000, '', 'pkc', '{}'));
select t.assert((select v from t.ids where k = 'resC') = 'applied' and (select expires_at from public.customer_packages where id = t.id('cp2')) between now() + interval '29 days' and now() + interval '31 days', 'configured expiry (30 days) applied at activation');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('c2a', public.book_appointment_with_package(t.id('cp2'), t.id('svc'), 'online_video', t.pday(25, '09:00'))::text);
select t.setid('c2b', public.book_appointment_with_package(t.id('cp2'), t.id('svc'), 'online_video', t.pday(25, '10:00'))::text);
select t.setid('c2c', public.book_appointment_with_package(t.id('cp2'), t.id('svc'), 'online_video', t.pday(25, '11:00'))::text);
select t.setid('c2d', public.book_appointment_with_package(t.id('cp2'), t.id('svc'), 'online_video', t.pday(26, '09:00'))::text);
select t.throws($$select public.book_appointment_with_package(t.id('cp2'), t.id('svc'), 'online_video', t.pday(26, '10:00'))$$, 'package of 4 allows 4 sessions only'); reset role;
update public.appointments set status = 'completed' where id in (t.id('c2a'), t.id('c2b'), t.id('c2c'), t.id('c2d'));
select t.assert((select status from public.customer_packages where id = t.id('cp2')) = 'completed' and (select sessions_used from public.customer_packages where id = t.id('cp2')) = 4, 'package completes when every session has been delivered');
update public.consultation_packages set expiry_days = null where id = t.id('pkg');
select 'PACKAGE TESTS OK';
