\set ON_ERROR_STOP on
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');
update public.nutritionists set consultation_modes = '{online_video,telephone,physical}' where id = t.id('n');
update public.appointments set status = 'cancelled' where status in ('confirmed','balance_due') and starts_at > now() - interval '1 hour' and starts_at < now() + interval '1 day';   -- clear earlier fixtures that overlap the video window
-- appointments: A starts in 5 min (inside window), B in 3 hours (too early), C ended 3 hours ago (closed), D inside window but unpaid, E telephone
insert into public.appointments(id, customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor)
select x.id, '00000000-0000-0000-0000-0000000000c1', x.nid::uuid, n.category_id, t.id('svc'), x.mode::public.consultation_mode, 'confirmed', x.s, x.s + interval '45 minutes', 45, 100000, 50, 50000
from (values
 ('90000000-0000-0000-0000-00000000000a'::uuid, '10000000-0000-0000-0000-000000000001', 'online_video', now() + interval '5 minutes'),
 ('90000000-0000-0000-0000-00000000000b'::uuid, '10000000-0000-0000-0000-000000000001', 'online_video', now() + interval '3 hours'),
 ('90000000-0000-0000-0000-00000000000c'::uuid, '10000000-0000-0000-0000-000000000001', 'online_video', now() - interval '30 hours'),
 ('90000000-0000-0000-0000-00000000000d'::uuid, '10000000-0000-0000-0000-000000000002', 'online_video', now() + interval '8 minutes'),
 ('90000000-0000-0000-0000-00000000000e'::uuid, '10000000-0000-0000-0000-000000000001', 'telephone', now() + interval '2 days')) x(id, nid, mode, s)
join public.nutritionists n on n.id = x.nid::uuid;
update public.nutritionists set consultation_modes = '{online_video,telephone,physical}' where id = '10000000-0000-0000-0000-000000000002';
-- pay A fully; D only the deposit
insert into public.payments(id, customer_id, provider, amount, status, verified_at, paid_at, provider_reference) values ('91000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 't', 100000, 'successful', now(), now(), 'va'), ('91000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000c1', 't', 50000, 'successful', now(), now(), 'vd');
insert into public.payment_allocations(payment_id, kind, appointment_id, amount) values ('91000000-0000-0000-0000-00000000000a', 'consultation_deposit', '90000000-0000-0000-0000-00000000000a', 50000), ('91000000-0000-0000-0000-00000000000a', 'consultation_balance', '90000000-0000-0000-0000-00000000000a', 50000), ('91000000-0000-0000-0000-00000000000d', 'consultation_deposit', '90000000-0000-0000-0000-00000000000d', 50000);
create function t.va(uid uuid, appt text) returns text language plpgsql as $$ declare r record; begin perform t.as_user(uid); select * into r from public.video_room_access(appt::uuid); return r.allowed::text || ':' || r.reason || ':' || coalesce(r.role, '-'); end $$; grant execute on function t.va(uuid, text) to public;

-- 1. video access (run as each user role)
set role authenticated;
select t.assert(t.va('00000000-0000-0000-0000-0000000000c1', '90000000-0000-0000-0000-00000000000a') = 'true:ok:customer', 'paid customer may join inside the window');
select t.assert(t.va('00000000-0000-0000-0000-0000000000b1', '90000000-0000-0000-0000-00000000000a') = 'true:ok:nutritionist', 'assigned nutritionist may join');
select t.assert(t.va('00000000-0000-0000-0000-0000000000b1', '90000000-0000-0000-0000-00000000000b') = 'false:too_early:nutritionist', 'room is closed before the access window');
select t.assert(t.va('00000000-0000-0000-0000-0000000000c1', '90000000-0000-0000-0000-00000000000c') = 'false:closed:customer', 'room is closed after the access window');
select t.assert(t.va('00000000-0000-0000-0000-0000000000c1', '90000000-0000-0000-0000-00000000000d') = 'false:balance_unpaid:customer', 'customer blocked until the balance is paid');
select t.assert(t.va('00000000-0000-0000-0000-0000000000b2', '90000000-0000-0000-0000-00000000000d') = 'true:ok:nutritionist', 'nutritionist is not blocked by the customer balance');
select t.assert(t.va('00000000-0000-0000-0000-0000000000c1', '90000000-0000-0000-0000-00000000000e') like 'false:not_video:%', 'telephone consultations have no video room');
select t.assert(t.va('00000000-0000-0000-0000-0000000000c2', '90000000-0000-0000-0000-00000000000a') = 'false:not_authorised:-', 'another customer cannot enter');
select t.assert(t.va('00000000-0000-0000-0000-0000000000b2', '90000000-0000-0000-0000-00000000000a') = 'false:not_authorised:-', 'an unrelated nutritionist cannot enter');
select t.assert(t.va('00000000-0000-0000-0000-0000000000a2', '90000000-0000-0000-0000-00000000000a') = 'false:not_authorised:-', 'an admin without video.join cannot enter');
select t.assert(t.va('00000000-0000-0000-0000-0000000000a1', '90000000-0000-0000-0000-00000000000a') = 'true:ok:admin', 'super admin is explicitly authorised');
reset role;
select t.assert(public.register_video_room('90000000-0000-0000-0000-00000000000a', 'daily', 'da-test-room') = 'da-test-room' and public.register_video_room('90000000-0000-0000-0000-00000000000a', 'daily', 'other') = 'da-test-room', 'room is registered once and reused');
select t.assert((select recording_enabled from public.video_rooms where appointment_id = '90000000-0000-0000-0000-00000000000a') = false, 'recording disabled by default');
set role authenticated; select t.as_user('00000000-0000-0000-0000-0000000000c1');
select t.throws($$select public.register_video_room('90000000-0000-0000-0000-00000000000a', 'daily', 'x')$$, 'clients cannot register rooms', '42501'); reset role;

-- 2. messaging
select t.setid('nuser', user_id::text) from public.nutritionists where id = t.id('n');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.throws($$select public.get_or_create_conversation(t.id('nuser'))$$, 'customer without a booking cannot start a conversation', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.setid('conv', public.get_or_create_conversation(t.id('nuser'))::text);
select t.assert(public.get_or_create_conversation(t.id('nuser')) = t.id('conv'), 'conversation is created once');
insert into public.messages(conversation_id, sender_id, body) values (t.id('conv'), '00000000-0000-0000-0000-0000000000c1', 'Hello nutritionist'), (t.id('conv'), '00000000-0000-0000-0000-0000000000c1', 'Second message');
select t.throws($$insert into public.messages(conversation_id, sender_id, body) values (t.id('conv'), '00000000-0000-0000-0000-0000000000b1', 'impersonated')$$, 'cannot send as someone else'); reset role;
select t.assert((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'new_message' and read_at is null) = 1, 'two unread messages produce a single alert');
select t.assert((select last_message_at from public.conversations where id = t.id('conv')) is not null, 'conversation ordering timestamp maintained');
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.assert((select count(*) from public.messages) = 0 and (select count(*) from public.conversations) = 0, 'other customers cannot read the thread'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b2'); set role authenticated;
select t.assert((select count(*) from public.messages) = 0, 'other nutritionists cannot read the thread'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.assert((select count(*) from public.messages) = 0, 'even administrators cannot read private messages'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.assert((select count(*) from public.messages where read_at is null) = 2, 'recipient sees 2 unread');
select public.mark_conversation_read(t.id('conv'));
select t.assert((select count(*) from public.messages where read_at is null) = 0, 'marking read stamps the messages');
insert into public.messages(conversation_id, sender_id, body) values (t.id('conv'), '00000000-0000-0000-0000-0000000000b1', 'Reply from nutritionist'); reset role;
select t.assert((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1' and kind = 'new_message' and read_at is null) = 1, 'customer alerted of the reply');
select t.assert((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'new_message' and read_at is null) = 0, 'reading cleared the nutritionist alert');
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
insert into public.messages(conversation_id, sender_id, body) values (t.id('conv'), '00000000-0000-0000-0000-0000000000b1', 'Another');
select t.assert(t.rows_affected($$update public.messages set read_at = now() where sender_id = auth.uid()$$) = 0, 'a sender cannot mark their own messages read'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$insert into public.messages(conversation_id, sender_id, body) values (t.id('conv'), '00000000-0000-0000-0000-0000000000c1', '   ')$$, 'blank messages rejected');
select t.throws($$insert into public.messages(conversation_id, sender_id, body) select t.id('conv'), '00000000-0000-0000-0000-0000000000c1', 'spam ' || g from generate_series(1, 40) g$$, 'flooding is rate limited'); reset role;

-- 3. notifications
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.notifications where user_id <> auth.uid()) = 0, 'users only ever see their own notifications');
select public.mark_all_notifications_read();
select t.assert((select count(*) from public.notifications where read_at is null) = 0, 'mark all read'); reset role;
select 'MESSAGING + VIDEO TESTS OK';
