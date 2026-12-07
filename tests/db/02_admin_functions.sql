\set ON_ERROR_STOP on
create or replace function t.as_user(uid uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid::text, false) $$;
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
 ('00000000-0000-0000-0000-0000000000b3','n3@x.com','{"full_name":"Nutri Three"}','{"provisioned":true}');

-- ops admin (no nutritionists.manage) may not create nutritionists
select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.throws($$select public.admin_create_nutritionist('00000000-0000-0000-0000-0000000000b3',(select id from public.nutritionist_categories where key='classic'),'BSc',5::smallint,'{a}','bio','{online_video}')$$, 'ops admin cannot create nutritionists', '42501');
select t.throws($$select public.admin_set_role('00000000-0000-0000-0000-0000000000a2','super_admin',true)$$, 'only super admin can grant roles', '42501');
reset role;

-- super admin can; one category; history & audit actor kept
select t.as_user('00000000-0000-0000-0000-0000000000a1'); set role authenticated;
select public.admin_create_nutritionist('00000000-0000-0000-0000-0000000000b3',(select id from public.nutritionist_categories where key='classic'),'BSc Nutrition',5::smallint,'{diabetes}','bio','{online_video,telephone}');
select public.admin_set_nutritionist_category((select id from public.nutritionists where user_id='00000000-0000-0000-0000-0000000000b3'),(select id from public.nutritionist_categories where key='premium'));
select t.assert((select count(*) from public.nutritionist_category_history where nutritionist_id=(select id from public.nutritionists where user_id='00000000-0000-0000-0000-0000000000b3'))=2, 'category history tracks change');
select t.assert((select count(*) from public.audit_logs where actor_id='00000000-0000-0000-0000-0000000000a1' and entity_type='nutritionists')>=2, 'audit logs retain acting admin');
select t.throws($$select public.admin_set_user_status('00000000-0000-0000-0000-0000000000a1','deactivated')$$, 'cannot deactivate yourself');
select public.admin_set_user_status('00000000-0000-0000-0000-0000000000b3','deactivated');
select t.assert((select count(*) from public.audit_logs where entity_type='user_profiles' and action='update' and actor_id='00000000-0000-0000-0000-0000000000a1')>=1, 'status change audited');
select t.assert((public.admin_overview()->>'customers')::int = 2, 'overview customers metric is real count');
reset role;

select t.as_user('00000000-0000-0000-0000-0000000000a2'); set role authenticated;
select t.assert((public.admin_overview()) ? 'customers' and not ((public.admin_overview()) ? 'active_nutritionists'), 'overview respects caller permissions');
reset role;
-- deactivated nutritionist is no longer publicly listed
set role anon;
select t.assert((select count(*) from public.public_nutritionists where user_id='00000000-0000-0000-0000-0000000000b3')=0, 'deactivated nutritionist hidden from public');
reset role;
select 'ADMIN FUNCTION TESTS OK';
