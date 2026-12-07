\set ON_ERROR_STOP on
create table t.ids(k text primary key, v text); grant all on t.ids to public;
create function t.id(k text) returns uuid language sql stable as $$ select v::uuid from t.ids where k = $1 $$; grant execute on function t.id(text) to public;
create function t.setid(k text, v text) returns void language sql as $$ insert into t.ids values ($1,$2) on conflict (k) do update set v = excluded.v $$; grant execute on function t.setid(text,text) to public;
create or replace function t.as_user(uid uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid::text, false) $$;

update public.user_profiles set status = 'active' where id = '00000000-0000-0000-0000-0000000000c1';  -- 01 deactivated c1
update public.nutritionist_categories set consultation_fee = 100000 where key = 'premium';
update public.nutritionists set consultation_modes = '{online_video,telephone,physical}' where id = '10000000-0000-0000-0000-000000000001';
-- fixtures: nutritionist b1 (premium), customers c1 (with assessment), c2 (without), availability Mon..Sun 09:00-12:00 / 15-min grid
insert into public.nutritionist_availability(nutritionist_id, weekday, start_time, end_time, slot_minutes)
  select '10000000-0000-0000-0000-000000000001', d, '09:00', '12:00', 15 from generate_series(0,6) d;
select t.setid('svc', (select id::text from public.consultation_services where key = 'initial'));
select t.setid('fu', (select id::text from public.consultation_services where key = 'follow_up'));
select t.setid('d', (current_date + 21)::text);   -- a date well in the future
select t.setid('n', '10000000-0000-0000-0000-000000000001');
create function t.at(hhmm text) returns timestamptz language sql stable as $$ select ((select v::date from t.ids where k='d') + hhmm::time) at time zone 'Africa/Kampala' $$; grant execute on function t.at(text) to public;

-- 1. assessment is required before booking
delete from public.nutrition_assessments where customer_id = '00000000-0000-0000-0000-0000000000c2' returning 1;
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('09:00'))$$, 'booking requires an assessment (c2)');
reset role;
insert into public.nutrition_assessments(customer_id, weight_kg, height_cm) values ('00000000-0000-0000-0000-0000000000c2', 60, 160);

-- 2. slots
set role anon;
select t.assert((select count(*) from public.get_available_slots(t.id('n'), t.id('svc'), (select v::date from t.ids where k='d'))) = 10, 'anon can search slots: 09:00-12:00, 45-min sessions on a 15-min grid = starts 09:00..11:15');
reset role;

-- 3. book
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('a1', public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('09:00'))::text);
select t.assert((select deposit_minor from public.appointments where id = t.id('a1')) = 50000 and (select price_minor from public.appointments where id = t.id('a1')) = 100000 and (select status from public.appointments where id = t.id('a1')) = 'pending_payment', 'deposit is 50% of the snapshot fee; status pending_payment');
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'telephone', t.at('11:00'), null)$$, 'telephone booking needs a phone number', 'P0001');
select t.assert((select count(*) from public.appointments where status = 'pending_payment') = 1, 'rejected bookings leave nothing behind');
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'physical', t.at('11:00'), null, null, '{}')$$, 'physical booking needs an address');
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('02:00'))$$, 'cannot book outside working hours');
reset role;
-- 4. conflicts (exact and overlapping start) for another customer
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('09:00'))$$, 'same slot is refused');
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('09:30'))$$, 'overlapping slot is refused');
select t.assert((select count(*) from public.get_available_slots(t.id('n'), t.id('svc'), (select v::date from t.ids where k='d')) where slot_start = t.at('09:30')) = 0, 'booked time disappears from search');
select t.assert((select count(*) from public.get_available_slots(t.id('n'), t.id('svc'), (select v::date from t.ids where k='d')) where slot_start = t.at('09:45')) = 1, 'adjacent time stays available');
reset role;

-- 5. payment intent: only the owner; amount computed server-side
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select * from public.create_payment_for_appointment(t.id('a1'), 'consultation_deposit')$$, 'another customer cannot start a payment', '42501');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('p1', (select payment_id::text from public.create_payment_for_appointment(t.id('a1'), 'consultation_deposit')));
select t.assert((select amount from public.payments where id = t.id('p1')) = 50000, 'payment amount = deposit');
select t.throws($$select * from public.create_payment_for_appointment(t.id('a1'), 'consultation_balance')$$, 'cannot pay balance before confirmation');
reset role;

-- 6. payment result (service role): mismatch, success, duplicates
select t.assert(public.apply_payment_result(t.id('p1'), 'trk1:successful', 'successful', 49999, 'MTNMobileMoney', 'trk1', '{}') = 'amount_mismatch', 'wrong amount is never applied');
select t.assert((select status from public.appointments where id = t.id('a1')) = 'pending_payment', 'appointment still pending after mismatch');
select t.assert(public.apply_payment_result(t.id('p1'), 'trk1:pending', 'pending', 50000, null, 'trk1', '{}') = 'pending', 'pending status recorded, nothing confirmed');
select t.assert((select status from public.appointments where id = t.id('a1')) = 'pending_payment', 'pending never confirms');
select t.assert(public.apply_payment_result(t.id('p1'), 'trk1:ok', 'successful', 50000, 'MTNMobileMoney', 'trk1', '{}') = 'applied', 'verified success applied');
select t.assert((select status from public.appointments where id = t.id('a1')) = 'confirmed' and (select hold_expires_at from public.appointments where id = t.id('a1')) is null, 'appointment confirmed only after verified deposit');
select t.assert((select method from public.payments where id = t.id('p1')) = 'mtn_mobile_money' and (select verified_at from public.payments where id = t.id('p1')) is not null, 'method + verified_at stored');
select t.assert(public.apply_payment_result(t.id('p1'), 'trk1:ok', 'successful', 50000, 'MTNMobileMoney', 'trk1', '{}') = 'duplicate', 'same callback replayed is a no-op');
select t.assert(public.apply_payment_result(t.id('p1'), 'trk1:ok2', 'successful', 50000, 'MTNMobileMoney', 'trk1', '{}') = 'already_processed', 'another success event for the same payment is a no-op');
select t.assert((select count(*) from public.notifications where dedupe_key in ('confirmed:' || t.id('a1'), 'booking:' || t.id('a1'), 'payment:' || t.id('p1'))) = 3, 'exactly one notification per event despite replays');
select t.assert((select count(*) from public.receipts where payment_id = t.id('p1')) = 1, 'one receipt issued');
select t.assert((select count(*) from public.customer_assignments where customer_id = '00000000-0000-0000-0000-0000000000c1' and nutritionist_id = t.id('n') and active) = 1, 'nutritionist assigned on confirmation');
select t.assert((select balance_minor from public.appointment_balances where appointment_id = t.id('a1')) = 50000, 'remaining 50% tracked');

-- 7. balance payment
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('p2', (select payment_id::text from public.create_payment_for_appointment(t.id('a1'), 'consultation_balance')));
select t.assert((select amount from public.payments where id = t.id('p2')) = 50000, 'balance amount = fee - paid');
reset role;
update public.appointments set status = 'balance_due' where id = t.id('a1');
select t.assert(public.apply_payment_result(t.id('p2'), 'trk2:ok', 'successful', 50000, 'AirtelMoney', 'trk2', '{}') = 'applied', 'balance applied');
select t.assert((select balance_minor from public.appointment_balances where appointment_id = t.id('a1')) = 0 and (select status from public.appointments where id = t.id('a1')) = 'confirmed', 'fully paid -> balance 0 and status confirmed');

-- 8. reschedule keeps payments and original record
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('a1b', public.reschedule_appointment(t.id('a1'), t.at('10:30'))::text);
reset role;
select t.assert((select status from public.appointments where id = t.id('a1')) = 'rescheduled' and (select status from public.appointments where id = t.id('a1b')) = 'confirmed' and (select rescheduled_from_id from public.appointments where id = t.id('a1b')) = t.id('a1'), 'original retained as rescheduled; new booking linked');
select t.assert((select paid_minor from public.appointment_balances where appointment_id = t.id('a1b')) = 100000, 'payments moved to the rescheduled booking');
select t.assert((select count(*) from public.get_available_slots(t.id('n'), t.id('svc'), (select v::date from t.ids where k='d')) where slot_start = t.at('09:00')) = 1, 'old slot freed');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select public.reschedule_appointment(t.id('a1b'), t.at('11:00'))$$, 'cannot reschedule someone else''s booking', '42501');
reset role;

-- 9. cancellation: window + refunds
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select public.cancel_appointment(t.id('a1b'), 'change of plans');
reset role;
select t.assert((select count(*) from public.refunds where status = 'requested' and payment_id in (t.id('p1'), t.id('p2'))) = 2 and (select sum(amount) from public.refunds where payment_id in (t.id('p1'), t.id('p2'))) = 100000, 'eligible cancellation raises refund requests for everything paid');
insert into public.appointments(id, customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor)
  select gen_random_uuid(), '00000000-0000-0000-0000-0000000000c1', t.id('n'), category_id, t.id('svc'), 'online_video', 'confirmed', now() + interval '2 hours', now() + interval '2 hours 45 minutes', 45, 100000, 50, 50000 from public.nutritionists where id = t.id('n');
select t.setid('late', (select id::text from public.appointments where starts_at > now() and starts_at < now() + interval '3 hours' limit 1));
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.cancel_appointment(t.id('late'))$$, 'cancellation inside the 24h window is refused for customers');
reset role;

-- 10. late payment after hold expiry: slot lost -> refund requested, not confirmed
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('a3', public.book_appointment(t.id('n'), t.id('svc'), 'telephone', t.at('11:00'), '+256700000009')::text);
select t.setid('p3', (select payment_id::text from public.create_payment_for_appointment(t.id('a3'), 'consultation_deposit')));
reset role;
update public.appointments set hold_expires_at = now() - interval '1 minute' where id = t.id('a3');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.setid('a4', public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.at('11:00'))::text);   -- takes the expired slot
reset role;
select t.assert((select status from public.appointments where id = t.id('a3')) = 'cancelled', 'expired hold released on demand');
select t.assert(public.apply_payment_result(t.id('p3'), 'trk3:ok', 'successful', 50000, 'MTNMobileMoney', 'trk3', '{}') = 'late_payment_slot_lost_refund_requested', 'late payment for a lost slot is flagged for refund');
select t.assert((select status from public.appointments where id = t.id('a3')) = 'cancelled' and (select status from public.appointments where id = t.id('a4')) = 'pending_payment', 'neither booking is corrupted');

-- 11. maintenance
update public.appointments set starts_at = now() + interval '30 minutes', ends_at = now() + interval '75 minutes' where id = t.id('late');
select public.run_booking_maintenance();
select t.assert((select status from public.appointments where id = t.id('late')) = 'balance_due', 'unpaid balance inside 24h becomes balance_due');
select t.assert((select count(*) from public.notifications where dedupe_key = 'reminder:' || t.id('late')) = 2, 'one reminder each for customer and nutritionist');
select public.run_booking_maintenance();
select t.assert((select count(*) from public.notifications where dedupe_key = 'reminder:' || t.id('late')) = 2, 'maintenance is idempotent (no duplicate reminders)');

-- 12. clients cannot call privileged functions
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.apply_payment_result(t.id('p3'), 'x', 'successful', 50000, null, null, '{}')$$, 'customers cannot apply payment results', '42501');
select t.throws($$select public.run_booking_maintenance()$$, 'customers cannot run maintenance', '42501');
select t.throws($$insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor) select customer_id, nutritionist_id, category_id, service_id, mode, starts_at + interval '5 day', ends_at + interval '5 day', duration_minutes, 1, 50, 0 from public.appointments limit 1$$, 'no direct appointment inserts', '42501');
reset role;
select 'BOOKING TESTS OK';
