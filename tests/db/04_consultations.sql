\set ON_ERROR_STOP on
-- fixtures: reuse n1 (premium, modes all), c1 assigned to n1; a past confirmed appointment + a future one
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2');
insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor)
select '00000000-0000-0000-0000-0000000000c1', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'confirmed', now() - interval '3 hours', now() - interval '2 hours 15 minutes', 45, 100000, 50, 50000 from public.nutritionists n where n.id = t.id('n');
insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor)
select '00000000-0000-0000-0000-0000000000c1', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'confirmed', now() - interval '6 hours', now() - interval '5 hours 15 minutes', 45, 100000, 50, 50000 from public.nutritionists n where n.id = t.id('n');
insert into public.appointments(customer_id, nutritionist_id, category_id, service_id, mode, status, starts_at, ends_at, duration_minutes, price_minor, deposit_percent, deposit_minor)
select '00000000-0000-0000-0000-0000000000c1', t.id('n'), n.category_id, t.id('svc'), 'online_video', 'confirmed', now() + interval '30 days', now() + interval '30 days 45 minutes', 45, 100000, 50, 50000 from public.nutritionists n where n.id = t.id('n');
select t.setid('pa', (select id::text from public.appointments where status = 'confirmed' and starts_at < now() order by starts_at desc limit 1));
select t.setid('pb', (select id::text from public.appointments where status = 'confirmed' and starts_at < now() order by starts_at asc limit 1));
select t.setid('fa', (select id::text from public.appointments where status = 'confirmed' and starts_at > now() + interval '20 days' limit 1));
select t.setid('c1', '00000000-0000-0000-0000-0000000000c1'); select t.setid('c2', '00000000-0000-0000-0000-0000000000c2');

-- 1. finish consultation
select t.as_user('00000000-0000-0000-0000-0000000000b2'); set role authenticated;
select t.throws($$select public.finish_consultation(t.id('pa'), 'completed')$$, 'another nutritionist cannot close it', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.throws($$select public.finish_consultation(t.id('pa'), 'completed')$$, 'customers cannot close consultations', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.throws($$select public.finish_consultation(t.id('fa'), 'completed')$$, 'cannot complete a consultation that has not started');
select public.finish_consultation(t.id('pa'), 'completed');
select t.assert((select status from public.appointments where id = t.id('pa')) = 'completed' and (select completed_at from public.appointments where id = t.id('pa')) is not null, 'completed with timestamp');
select t.throws($$select public.finish_consultation(t.id('pa'), 'no_show')$$, 'cannot close twice'); reset role;

-- 2. notes are private
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
insert into public.consultation_notes(appointment_id, nutritionist_id, customer_id, private_notes, recommendations) values (t.id('pa'), t.id('n'), t.id('c1'), 'private clinical thoughts', 'drink water');
select t.throws($$insert into public.consultation_notes(appointment_id, nutritionist_id, customer_id, private_notes) values (t.id('pb'), t.id('n'), t.id('c2'), 'x')$$, 'note cannot link an appointment to a different customer'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.consultation_notes) = 0, 'customer can never read private consultation notes'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert((select count(*) from public.consultation_notes) = 0, 'admin without records permission cannot read notes'); reset role;

-- 3. report workflow
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.setid('r1', '61000000-0000-0000-0000-000000000001');
insert into public.consultation_reports(id, appointment_id, customer_id, nutritionist_id, content) values (t.id('r1'), t.id('pa'), t.id('c1'), t.id('n'), '{"observations":"good","recommendations":"more veg"}');
select t.throws($$insert into public.consultation_reports(appointment_id, customer_id, nutritionist_id) values (t.id('pb'), t.id('c2'), t.id('n'))$$, 'report must match the appointment customer');
update public.consultation_reports set content = '{"observations":"better","recommendations":"more veg"}' where id = t.id('r1');
update public.consultation_reports set status = 'submitted' where id = t.id('r1'); reset role;
select t.assert((select count(*) from public.notifications where kind = 'report_submitted') >= 1, 'approvers notified of submission');
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;   -- ops admin: no reports.approve
select t.assert(t.rows_affected($$update public.consultation_reports set status = 'approved' where id = t.id('r1')$$) = 0, 'admin without reports.approve cannot approve'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.consultation_reports) = 0, 'customer cannot see a submitted (unapproved) report'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.throws($$update public.consultation_reports set status = 'returned' where id = t.id('r1')$$, 'returning requires a reason');
update public.consultation_reports set status = 'returned', return_reason = 'Add goals and targets' where id = t.id('r1'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.assert((select status from public.consultation_reports where id = t.id('r1')) = 'returned', 'nutritionist sees it returned');
update public.consultation_reports set content = '{"observations":"better","goals":"lose 4kg"}', status = 'submitted' where id = t.id('r1'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
update public.consultation_reports set status = 'approved' where id = t.id('r1'); reset role;
select t.assert((select status from public.consultation_reports where id = t.id('r1')) = 'approved' and (select approved_at from public.consultation_reports where id = t.id('r1')) is not null, 'approved with timestamp');
select t.assert((select count(*) from public.report_versions where report_id = t.id('r1')) >= 5, 'every step kept in version history');
select t.assert((select count(*) from public.notifications where kind = 'report_approved' and user_id = '00000000-0000-0000-0000-0000000000c1') = 1, 'customer notified once on approval');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.consultation_reports) = 1, 'customer sees the approved report');
select t.assert(t.rows_affected($$update public.consultation_reports set content = '{}' where id = t.id('r1')$$) = 0, 'customer cannot edit reports'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.assert(t.rows_affected($$update public.consultation_reports set content = '{"x":1}' where id = t.id('r1')$$) = 0, 'approved report cannot be edited by its author'); reset role;

-- 4. meal plans
select t.as_user('00000000-0000-0000-0000-0000000000b2'); set role authenticated;
select t.throws($$insert into public.meal_plans(customer_id, nutritionist_id, title) values (t.id('c1'), (select id from public.nutritionists where user_id = auth.uid()), 'sneaky')$$, 'unassigned nutritionist cannot create plans for a customer'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
select t.setid('m1', '62000000-0000-0000-0000-000000000001');
insert into public.meal_plans(id, customer_id, nutritionist_id, appointment_id, title, goals, start_date) values (t.id('m1'), t.id('c1'), t.id('n'), t.id('pa'), '7-day plan', 'lose weight', current_date);
insert into public.meal_plan_items(meal_plan_id, day_index, meal_type, food_items, portion) values (t.id('m1'), 1, 'breakfast', 'Oats with fruit', '1 bowl'), (t.id('m1'), 1, 'lunch', 'Grilled fish, greens', '1 plate'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.meal_plans) = 0 and (select count(*) from public.meal_plan_items) = 0, 'draft meal plan and its items are invisible to the customer'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
update public.meal_plans set status = 'active' where id = t.id('m1'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
select t.assert((select count(*) from public.meal_plans) = 1 and (select count(*) from public.meal_plan_items) = 2, 'active plan + items visible to the customer');
select t.assert(t.rows_affected($$update public.meal_plans set title = 'hacked'$$) = 0, 'customer cannot edit plan'); reset role;
select t.assert((select count(*) from public.notifications where kind = 'meal_plan') = 1, 'customer notified when plan activated');

-- 5. progress
select t.as_user('00000000-0000-0000-0000-0000000000c1'); set role authenticated;
insert into public.progress_records(customer_id, weight_kg, recorded_by, recorded_on) values (t.id('c1'), 80.5, t.id('c1'), current_date - 7);
select t.throws($$insert into public.progress_records(customer_id, weight_kg, recorded_by) values (t.id('c2'), 60, t.id('c1'))$$, 'cannot record progress for someone else'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); set role authenticated;
insert into public.progress_records(customer_id, weight_kg, observation, recorded_by) values (t.id('c1'), 79.0, 'steady', auth.uid());
select t.assert((select count(*) from public.progress_records) = 2, 'nutritionist sees assigned customer progress');
select public.log_sensitive_access('customer_record', t.id('c1')::text); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000b2'); set role authenticated;
select t.assert((select count(*) from public.progress_records) = 0, 'unassigned nutritionist sees no progress'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.assert((select count(*) from public.progress_records) = 0, 'customers cannot see each other''s progress'); reset role;
select t.assert((select count(*) from public.audit_logs where action = 'sensitive_read' and actor_id = '00000000-0000-0000-0000-0000000000b1') = 1, 'sensitive record access is logged');
select 'CONSULTATION TESTS OK';
