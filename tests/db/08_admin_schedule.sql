\set ON_ERROR_STOP on
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;     -- ops admin: no nutritionists.manage
select t.assert(t.rows_affected($$insert into public.nutritionist_availability(nutritionist_id, weekday, start_time, end_time) select t.id('n'), 3, '08:00', '09:00' where false$$) = 0, 'sanity');
select t.throws($$insert into public.nutritionist_availability(nutritionist_id, weekday, start_time, end_time) values (t.id('n'), 3, '08:00', '09:00')$$, 'admin without nutritionists.manage cannot edit schedules'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;     -- super admin
insert into public.nutritionist_availability(nutritionist_id, weekday, start_time, end_time) values (t.id('n'), 3, '08:00', '09:00');
insert into public.availability_exceptions(nutritionist_id, kind, starts_at, ends_at) values (t.id('n'), 'leave', now() + interval '60 days', now() + interval '61 days');
select t.assert((select count(*) from public.nutritionist_availability where nutritionist_id = t.id('n') and weekday = 3 and start_time = '08:00') = 1, 'authorised admin edits a nutritionist schedule');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b2'); set role authenticated;     -- a different nutritionist
select t.throws($$insert into public.nutritionist_availability(nutritionist_id, weekday, start_time, end_time) values (t.id('n'), 4, '08:00', '09:00')$$, 'a nutritionist cannot edit another nutritionist''s schedule'); reset role;
select 'ADMIN SCHEDULE TESTS OK';
