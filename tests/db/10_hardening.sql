\set ON_ERROR_STOP on
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');
-- 1. privileged helpers are no longer reachable from the browser
set role anon;
select t.throws($$select public.write_audit(null, 'forged', 'x', 'x')$$, 'anonymous users cannot forge audit entries', '42501');
select t.throws($$select public.log_sensitive_access('x', 'y')$$, 'anonymous users cannot call the access logger', '42501');
select t.throws($$insert into public.public_nutritionists(id) values (gen_random_uuid())$$, 'the public directory view rejects inserts');
select t.throws($$update public.public_nutritionists set full_name = 'x'$$, 'the public directory view rejects updates');
select t.throws($$delete from public.public_nutritionists$$, 'the public directory view rejects deletes');
reset role;
select t.assert(not has_table_privilege('anon', 'public.public_nutritionists', 'insert,update,delete,truncate') and not has_table_privilege('authenticated', 'public.public_nutritionists', 'insert,update,delete,truncate') and has_table_privilege('anon', 'public.public_nutritionists', 'select'), 'directory view: SELECT only for anon and signed-in users');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.write_audit('00000000-0000-0000-0000-0000000000a1', 'forged', 'x', 'x')$$, 'signed-in users cannot forge audit entries as someone else', '42501');
select t.throws($$select public.require_permission('finance.view')$$, 'internal permission helper is private', '42501');
select t.throws($$select public.setting_num('booking.hold_minutes', 1)$$, 'internal settings reader is private', '42501');
select t.throws($$select public.check_rate_limit('k', 1, 60)$$, 'rate limiter is server-only', '42501');
select t.throws($$select public.audit_row_change()$$, 'trigger functions cannot be called directly', '42501');
select t.assert((select count(*) from public.public_nutritionists) >= 1, 'directory view still readable'); reset role;

-- 2. rate limiter (server side)
select t.assert(public.check_rate_limit('t:login:1', 3, 60) and public.check_rate_limit('t:login:1', 3, 60) and public.check_rate_limit('t:login:1', 3, 60), 'first 3 attempts allowed');
select t.assert(not public.check_rate_limit('t:login:1', 3, 60), '4th attempt blocked');
select t.assert(public.check_rate_limit('t:login:2', 3, 60), 'a different key is unaffected');
select pg_sleep(1.2);
select t.assert(public.check_rate_limit('t:win', 1, 1) and not public.check_rate_limit('t:win', 1, 1), 'blocked inside the window');
select pg_sleep(1.2);
select t.assert(public.check_rate_limit('t:win', 1, 1), 'allowed again once the window has passed');

-- 3. a customer cannot hoard unpaid slots
update public.appointments set status = 'cancelled' where customer_id = '00000000-0000-0000-0000-0000000000c1' and status = 'pending_payment';
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('h1', public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.pday(80, '09:00'))::text);
select t.setid('h2', public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.pday(80, '10:00'))::text);
select t.setid('h3', public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.pday(80, '11:00'))::text);
select t.throws($$select public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.pday(81, '09:00'))$$, 'a 4th simultaneous unpaid hold is refused');
select public.cancel_appointment(t.id('h1')); select public.cancel_appointment(t.id('h2')); select public.cancel_appointment(t.id('h3'));
select t.assert(public.book_appointment(t.id('n'), t.id('svc'), 'online_video', t.pday(81, '09:00')) is not null, 'holds free up once released');
select public.cancel_appointment((select id from public.appointments where customer_id = auth.uid() and status = 'pending_payment' limit 1)); reset role;

-- 4. data export is the caller's own data only
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('exp', public.export_my_data()::text); reset role;
select t.assert(((select v from t.ids where k = 'exp')::jsonb -> 'profile' ->> 'id') = '00000000-0000-0000-0000-0000000000c1'
  and jsonb_array_length((select v from t.ids where k = 'exp')::jsonb -> 'assessments') = (select count(*) from public.nutrition_assessments where customer_id = '00000000-0000-0000-0000-0000000000c1')
  and jsonb_array_length((select v from t.ids where k = 'exp')::jsonb -> 'payments') = (select count(*) from public.payments where customer_id = '00000000-0000-0000-0000-0000000000c1'), 'export contains exactly the caller''s records');
select t.assert(position('c2@x.com' in (select v from t.ids where k = 'exp')) = 0, 'export contains nobody else''s details');
select t.assert((select count(*) from public.audit_logs where action = 'data_export' and actor_id = '00000000-0000-0000-0000-0000000000c1') = 1, 'the export is audit-logged');

-- 5. deletion request + erasure
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.throws($$select public.request_account_deletion()$$, 'only customers can request deletion', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select public.request_account_deletion(); reset role;
select t.assert((select count(*) from public.notifications where kind = 'deletion_request' and user_id = '00000000-0000-0000-0000-0000000000a1') >= 1, 'administrators are notified of a deletion request');
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.admin_anonymise_customer('00000000-0000-0000-0000-0000000000c2')$$, 'only a Super Admin can erase a customer', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.throws($$select public.admin_anonymise_customer('00000000-0000-0000-0000-0000000000b1')$$, 'a nutritionist account cannot be erased this way'); reset role;
insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor, contact_phone)
  select '00000000-0000-0000-0000-0000000000c2', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'confirmed', now() + interval '90 days', now() + interval '90 days 45 minutes', 45, 100000, 50, 50000, '+256700123456' from public.nutritionists n where n.id = t.id('n');
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.throws($$select public.admin_anonymise_customer('00000000-0000-0000-0000-0000000000c2')$$, 'erasure refused while a booking is still open'); reset role;
update public.appointments set status = 'cancelled' where customer_id = '00000000-0000-0000-0000-0000000000c2' and status in ('pending_payment','confirmed','balance_due');
update public.orders set status = 'cancelled' where customer_id = '00000000-0000-0000-0000-0000000000c2' and status in ('pending','confirmed','processing','dispatched');
select t.setid('payc2', count(*)::text) from public.payments where customer_id = '00000000-0000-0000-0000-0000000000c2';
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_anonymise_customer('00000000-0000-0000-0000-0000000000c2'); reset role;
select t.assert((select full_name from public.user_profiles where id = '00000000-0000-0000-0000-0000000000c2') = 'Deleted customer' and (select email from public.user_profiles where id = '00000000-0000-0000-0000-0000000000c2') like 'deleted+%@deleted.invalid' and (select phone from public.user_profiles where id = '00000000-0000-0000-0000-0000000000c2') is null, 'personal details scrubbed');
select t.assert((select count(*) from public.nutrition_assessments where customer_id = '00000000-0000-0000-0000-0000000000c2') = 0 and (select count(*) from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000c2') = 0 and (select contact_phone from public.appointments where customer_id = '00000000-0000-0000-0000-0000000000c2' limit 1) is null, 'health data removed, access roles removed, contact details cleared');
select t.assert((select count(*) from public.payments where customer_id = '00000000-0000-0000-0000-0000000000c2') = (select v::bigint from t.ids where k = 'payc2'), 'financial records are retained');
select t.assert((select count(*) from public.audit_logs where action = 'customer_erased') = 1, 'erasure is audit-logged');
select 'HARDENING TESTS OK';
