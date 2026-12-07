\set ON_ERROR_STOP on
update public.user_profiles set status = 'active' where id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000b1');
-- announcements
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.admin_broadcast('customers', 'Hi', 'x')$$, 'ops admin cannot broadcast without the permission', '42501'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select t.assert(public.admin_broadcast('customers', 'Holiday hours', 'We close early on Friday', '/account') >= 2, 'broadcast reaches active customers');
select t.throws($$select public.admin_broadcast('everyone', 'x', 'y', 'https://evil.example')$$, 'external links refused');
select t.throws($$select public.admin_broadcast('mars', 'x', 'y')$$, 'invalid audience refused'); reset role;
select t.assert((select count(*) from public.notifications where kind = 'announcement' and user_id = '00000000-0000-0000-0000-0000000000b1') = 0, 'customer announcement does not reach nutritionists');
select t.assert((select count(*) from public.audit_logs where action = 'broadcast') = 1, 'broadcast is audited');
-- permission editor
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.admin_set_role_permission('operations_admin', 'finance.view', true)$$, 'only Super Admin edits permissions', '42501');
select t.assert(not public.has_permission('finance.view'), 'ops admin lacks finance.view'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_set_role_permission('operations_admin', 'finance.view', true);
select t.throws($$select public.admin_set_role_permission('nutritionist', 'finance.view', true)$$, 'only admin roles are configurable'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert(public.has_permission('finance.view') and (public.finance_summary(current_date - 1, current_date) is not null), 'granted permission takes effect immediately'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_set_role_permission('operations_admin', 'finance.view', false); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert(not public.has_permission('finance.view'), 'revoked permission takes effect immediately'); reset role;
-- sensitive records: ops admin (no customers.records.view) sees nothing; granting it opens notes + assessments
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert((select count(*) from public.consultation_notes) = 0 and (select count(*) from public.nutrition_assessments) = 0, 'without records permission admins see no clinical data'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_set_role_permission('operations_admin', 'customers.records.view', true); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments) > 0, 'with the records permission an admin can read assessments');
select public.log_sensitive_access('customer_record', 'x'); reset role;
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_set_role_permission('operations_admin', 'customers.records.view', false); reset role;
select 'ADMIN TOOLS TESTS OK';
