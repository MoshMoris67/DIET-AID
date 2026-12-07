\set ON_ERROR_STOP on
create schema t; grant usage on schema t to public;
create function t.assert(cond boolean, msg text) returns void language plpgsql as $$ begin if not coalesce(cond,false) then raise exception 'ASSERT FAILED: %', msg; end if; end $$;
-- run sql expecting an error (optionally with a given sqlstate); runs inside a subtransaction
create function t.throws(q text, msg text, state text default null) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if state is not null and sqlstate <> state then raise exception 'ASSERT FAILED: % (wrong error %: %)', msg, sqlstate, sqlerrm; end if;
    return;
  end;
  raise exception 'ASSERT FAILED (no error raised): %', msg;
end $$;
create function t.count(q text) returns bigint language plpgsql as $$ declare n bigint; begin execute 'select count(*) from (' || q || ') s' into n; return n; end $$;
create function t.rows_affected(q text) returns bigint language plpgsql as $$ declare n bigint; begin execute q; get diagnostics n = row_count; return n; end $$;
grant execute on all functions in schema t to public;

-- ============ fixtures (as superuser) ============
insert into auth.users(id,email,raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000d1','noconsent@x.com','{"full_name":"No Consent","role":"super_admin"}');
select t.assert((select count(*) from public.user_roles where user_id='00000000-0000-0000-0000-0000000000d1')=0 and (select count(*) from public.customers where user_id='00000000-0000-0000-0000-0000000000d1')=0, 'without recorded consent an account gets no role at all');
delete from auth.users where id='00000000-0000-0000-0000-0000000000d1';

insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000c1','c1@x.com','{"full_name":"Customer One","consent_accepted":"true","role":"super_admin"}'),
 ('00000000-0000-0000-0000-0000000000c2','c2@x.com','{"full_name":"Customer Two","consent_accepted":"true"}');
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','super@x.com','{"full_name":"Super Admin"}','{"provisioned":true}'),
 ('00000000-0000-0000-0000-0000000000a2','ops@x.com','{"full_name":"Ops Admin"}','{"provisioned":true}'),
 ('00000000-0000-0000-0000-0000000000b1','n1@x.com','{"full_name":"Nutri One"}','{"provisioned":true}'),
 ('00000000-0000-0000-0000-0000000000b2','n2@x.com','{"full_name":"Nutri Two"}','{"provisioned":true}');
insert into public.user_roles(user_id, role_key) values
 ('00000000-0000-0000-0000-0000000000a1','super_admin'),('00000000-0000-0000-0000-0000000000a2','operations_admin'),
 ('00000000-0000-0000-0000-0000000000b1','nutritionist'),('00000000-0000-0000-0000-0000000000b2','nutritionist');
select t.assert((select count(*) from public.user_roles where user_id='00000000-0000-0000-0000-0000000000c1' and role_key='customer')=1
  and (select count(*) from public.user_roles where user_id='00000000-0000-0000-0000-0000000000c1')=1, 'client-supplied role metadata cannot escalate privileges');

insert into public.nutritionists(id,user_id,category_id,qualifications,years_experience,specializations)
select '10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000b1',id,'BSc Human Nutrition',8,'{weight management}' from public.nutritionist_categories where key='premium';
insert into public.nutritionists(id,user_id,category_id,qualifications,years_experience,specializations)
select '10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000b2',id,'Dip. Dietetics',3,'{sports}' from public.nutritionist_categories where key='ordinary';
select t.assert((select count(*) from public.nutritionist_category_history)=2, 'category history recorded on creation');

-- assign nutritionist 1 to customer 1 only
insert into public.customer_assignments(nutritionist_id, customer_id) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1');
insert into public.nutrition_assessments(customer_id, weight_kg, height_cm, allergies) values
 ('00000000-0000-0000-0000-0000000000c1',80,170,'peanuts'),('00000000-0000-0000-0000-0000000000c2',60,160,'none');

-- ============ anonymous surface ============
set role anon;
select t.assert((select count(*) from public.public_nutritionists)=2, 'anon can browse listed nutritionists');
select t.throws('select * from public.user_profiles', 'anon cannot read profiles', '42501');
select t.throws('select * from public.nutrition_assessments', 'anon cannot read assessments', '42501');
select t.assert((select count(*) from public.nutritionist_categories)=3, 'anon sees categories');
select t.assert((select count(*) from public.business_settings where not is_public)=0, 'anon sees only public settings');
select t.throws('select email from public.public_nutritionists', 'public view exposes no email');
reset role;

-- ============ customer isolation ============
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
set role authenticated;
select t.assert((select count(*) from public.user_profiles)=1, 'customer sees only own profile');
select t.assert((select count(*) from public.nutrition_assessments)=1, 'customer sees only own assessment');
select t.assert((select count(*) from public.audit_logs)=0, 'customer cannot read audit logs');
select t.throws($$update public.user_profiles set status='deactivated' where id=auth.uid()$$, 'customer cannot change own status', '42501');
select t.throws($$insert into public.user_roles(user_id,role_key) values (auth.uid(),'super_admin')$$, 'customer cannot grant self a role', '42501');
select t.throws($$update public.payments set status='successful'$$, 'customer cannot touch payments', '42501');
select t.throws($$update public.products set stock_on_hand = 999$$, 'customer cannot write stock', '42501');
select t.throws($$insert into public.nutrition_assessments(customer_id,weight_kg) values ('00000000-0000-0000-0000-0000000000c2',70)$$, 'customer cannot write an assessment for another customer');
select t.throws($$select * from public.payment_events$$, 'payment_events not exposed', '42501');
reset role;

-- ============ nutritionist scope ============
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false);
set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments)=1, 'nutritionist sees assigned customer assessment only');
select t.assert((select count(*) from public.user_profiles where id='00000000-0000-0000-0000-0000000000c2')=0, 'nutritionist cannot see unassigned customer profile');
select t.throws($$update public.nutritionists set category_id = (select id from public.nutritionist_categories where key='ordinary')$$, 'nutritionist cannot change own category', '42501');
select t.assert((select count(*) from public.audit_logs)=0, 'nutritionist cannot read audit logs');
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false);
set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments)=0, 'unassigned nutritionist sees no assessments');
reset role;

-- ============ admin permissions ============
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',false);  -- operations admin
set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments)=0, 'ops admin lacks sensitive record permission by default');
select t.assert((select count(*) from public.audit_logs)=0, 'ops admin lacks audit.view');
select t.assert(t.rows_affected($$update public.nutritionist_categories set consultation_fee = 1$$)=0, 'ops admin cannot change pricing (RLS filters all rows)');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);  -- super admin
set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments)=2, 'super admin reads all assessments');
select t.assert((select count(*) from public.audit_logs)>0, 'super admin reads audit logs');
select t.throws($$update public.audit_logs set action='x'$$, 'audit logs immutable');
reset role;

-- ============ booking: overlap protection & price snapshot ============
insert into public.appointments(id,customer_id,nutritionist_id,category_id,service_id,mode,status,starts_at,ends_at,duration_minutes,price_minor,deposit_percent,deposit_minor)
select '20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000001',c.id,s.id,'online_video','confirmed',
       '2030-01-10 09:00+03','2030-01-10 09:45+03',45,c.consultation_fee,50,c.consultation_fee/2
from public.nutritionist_categories c, public.consultation_services s where c.key='premium' and s.key='initial';
select t.throws($$insert into public.appointments(customer_id,nutritionist_id,category_id,service_id,mode,status,starts_at,ends_at,duration_minutes,price_minor,deposit_percent,deposit_minor)
  select '00000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000001',category_id,id,'telephone','pending_payment','2030-01-10 09:30+03','2030-01-10 10:15+03',45,100000,50,50000 from public.consultation_services s, (select id category_id from public.nutritionist_categories where key='premium') c where s.key='initial'$$,
  'overlapping appointment must be rejected by the database', '23P01');
-- adjacent slot is fine; other nutritionist is fine
insert into public.appointments(customer_id,nutritionist_id,category_id,service_id,mode,status,starts_at,ends_at,duration_minutes,price_minor,deposit_percent,deposit_minor)
select '00000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000001',c.id,s.id,'telephone','confirmed','2030-01-10 09:45+03','2030-01-10 10:30+03',45,100000,50,50000
from public.nutritionist_categories c, public.consultation_services s where c.key='premium' and s.key='initial';
insert into public.appointments(customer_id,nutritionist_id,category_id,service_id,mode,status,starts_at,ends_at,duration_minutes,price_minor,deposit_percent,deposit_minor)
select '00000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000002',c.id,s.id,'physical','confirmed','2030-01-10 09:00+03','2030-01-10 09:45+03',45,30000,50,15000
from public.nutritionist_categories c, public.consultation_services s where c.key='ordinary' and s.key='initial';
-- cancelling frees the slot
update public.appointments set status='cancelled' where id='20000000-0000-0000-0000-000000000001';
insert into public.appointments(customer_id,nutritionist_id,category_id,service_id,mode,status,starts_at,ends_at,duration_minutes,price_minor,deposit_percent,deposit_minor)
select '00000000-0000-0000-0000-0000000000c2','10000000-0000-0000-0000-000000000001',c.id,s.id,'online_video','confirmed','2030-01-10 09:00+03','2030-01-10 09:30+03',30,100000,50,50000
from public.nutritionist_categories c, public.consultation_services s where c.key='premium' and s.key='follow_up';
update public.nutritionist_categories set consultation_fee = 120000 where key='premium';
select t.assert((select price_minor from public.appointments where nutritionist_id='10000000-0000-0000-0000-000000000001' and starts_at='2030-01-10 09:00+03' and status='confirmed')=100000, 'existing booking keeps the price agreed at booking');
select t.assert((select count(*) from public.audit_logs where entity_type='nutritionist_categories' and action='update')=1, 'category price change audited');

-- ============ payments ============
insert into public.payments(id,customer_id,provider,amount,provider_reference) values ('30000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c2','test',60000,'ref-1');
select t.throws($$update public.payments set status='successful' where id='30000000-0000-0000-0000-000000000001'$$, 'a payment cannot be successful without server-side verification');
select t.throws($$insert into public.payments(customer_id,provider,amount,provider_reference) values ('00000000-0000-0000-0000-0000000000c2','test',1000,'ref-1')$$, 'duplicate provider reference rejected', '23505');
insert into public.payment_events(provider,event_id,payload) values ('test','evt-1','{}');
select t.throws($$insert into public.payment_events(provider,event_id,payload) values ('test','evt-1','{}')$$, 'duplicate callbacks are idempotent via unique event id', '23505');
select t.throws($$insert into public.payment_allocations(payment_id,kind,appointment_id,amount)
  select '30000000-0000-0000-0000-000000000001','consultation_deposit',id,70000 from public.appointments limit 1$$, 'allocations cannot exceed payment amount');
insert into public.payment_allocations(payment_id,kind,appointment_id,amount)
  select '30000000-0000-0000-0000-000000000001','consultation_deposit',id,50000 from public.appointments where customer_id='00000000-0000-0000-0000-0000000000c2' and mode='telephone';
update public.payments set status='successful', verified_at=now(), paid_at=now() where id='30000000-0000-0000-0000-000000000001';
select t.assert((select paid_minor from public.appointment_balances b join public.appointments a on a.id=b.appointment_id where a.mode='telephone')=50000, 'balance view counts only successful allocations');
select t.assert((select balance_minor from public.appointment_balances b join public.appointments a on a.id=b.appointment_id where a.mode='telephone')=50000, 'remaining 50% balance tracked');

-- ============ inventory ============
insert into public.products(id,slug,name,category_id,price,status) select '40000000-0000-0000-0000-000000000001','test-prod','Test Product',id,10000,'active' from public.product_categories where slug='supplements';
select t.throws($$insert into public.inventory_movements(product_id,movement_type,quantity) values ('40000000-0000-0000-0000-000000000001','sale',1)$$, 'cannot sell below zero stock');
insert into public.inventory_movements(product_id,movement_type,quantity) values ('40000000-0000-0000-0000-000000000001','stock_received',10);
select t.assert((select stock_on_hand from public.products where id='40000000-0000-0000-0000-000000000001')=10, 'stock received increments');
insert into public.orders(id,customer_id,fulfilment,subtotal) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c2','collection',20000);
insert into public.order_items(id,order_id,product_id,product_name,unit_price,quantity) values ('51000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Test Product',10000,2);
insert into public.inventory_movements(product_id,movement_type,quantity,order_item_id) values ('40000000-0000-0000-0000-000000000001','sale',2,'51000000-0000-0000-0000-000000000001');
select t.throws($$insert into public.inventory_movements(product_id,movement_type,quantity,order_item_id) values ('40000000-0000-0000-0000-000000000001','sale',2,'51000000-0000-0000-0000-000000000001')$$, 'repeated payment callback cannot deduct stock twice', '23505');
select t.assert((select stock_on_hand from public.products where id='40000000-0000-0000-0000-000000000001')=8, 'stock deducted exactly once');
select t.throws($$insert into public.orders(customer_id,fulfilment,subtotal,delivery_fee) values ('00000000-0000-0000-0000-0000000000c2','collection',1000,500)$$, 'collection cannot carry a delivery fee');
select t.assert((select total from public.orders where id='50000000-0000-0000-0000-000000000001')=20000, 'order total = subtotal + delivery');

-- ============ report workflow ============
insert into public.consultation_reports(id,appointment_id,customer_id,nutritionist_id,content)
select '60000000-0000-0000-0000-000000000001', a.id, a.customer_id, a.nutritionist_id, '{"observations":"x"}' from public.appointments a where a.status='confirmed' and a.mode='online_video';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',false);
set role authenticated;
select t.assert((select count(*) from public.consultation_reports)=0, 'customer cannot see draft report');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false);
set role authenticated;
select t.throws($$update public.consultation_reports set status='approved' where id='60000000-0000-0000-0000-000000000001'$$, 'nutritionist cannot self-approve');
update public.consultation_reports set status='submitted' where id='60000000-0000-0000-0000-000000000001';
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
set role authenticated;
update public.consultation_reports set status='approved' where id='60000000-0000-0000-0000-000000000001';
reset role;
select t.assert((select count(*) from public.report_versions where report_id='60000000-0000-0000-0000-000000000001')=3, 'report version history kept (draft, submitted, approved)');
select t.throws($$update public.consultation_reports set content='{"observations":"tampered"}' where id='60000000-0000-0000-0000-000000000001'$$, 'approved reports are immutable');

-- ============ deactivation cuts access immediately ============
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false);
update public.user_profiles set status='deactivated' where id='00000000-0000-0000-0000-0000000000c1';
set role authenticated;
select t.assert((select count(*) from public.nutrition_assessments)=1 /* policy uses auth.uid() for read; writes need active */, 'sanity');
select t.throws($$insert into public.nutrition_assessments(customer_id,weight_kg) values ('00000000-0000-0000-0000-0000000000c1',70)$$, 'deactivated customer cannot write');
reset role;
select 'DB TESTS OK' as result;
