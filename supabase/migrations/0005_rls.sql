-- Row-level security + least-privilege grants. Every table has RLS enabled; clients get only what is granted here.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ---------- public (anonymous) read surface ----------
create or replace view public.public_nutritionists as
select n.id, n.user_id, p.full_name, n.photo_path, n.qualifications, n.years_experience, n.specializations, n.bio,
       n.consultation_modes, c.id as category_id, c.key as category_key, c.name as category_name,
       c.consultation_fee, c.currency
from public.nutritionists n
join public.user_profiles p on p.id = n.user_id and p.status = 'active'
join public.nutritionist_categories c on c.id = n.category_id and c.active
where n.is_listed;          -- owner-privileged view: exposes only these safe columns
grant select on public.public_nutritionists to anon, authenticated;

grant select on public.currencies, public.nutritionist_categories, public.consultation_services, public.predefined_locations,
  public.consultation_packages, public.product_categories, public.products, public.product_images, public.delivery_zones,
  public.delivery_zone_locations, public.delivery_rates, public.business_settings, public.nutritionist_availability to anon, authenticated;
create policy currencies_read on public.currencies for select using (active);
create policy categories_read on public.nutritionist_categories for select using (active or public.has_permission('categories.manage'));
create policy services_read on public.consultation_services for select using (active or public.has_permission('services.manage'));
create policy locations_read on public.predefined_locations for select using (active or public.has_permission('services.manage'));
create policy packages_read on public.consultation_packages for select using (active or public.has_permission('services.manage'));
create policy product_categories_read on public.product_categories for select using (active or public.has_permission('products.manage'));
create policy products_read on public.products for select using (status = 'active' or public.has_permission('products.manage') or public.has_permission('inventory.manage'));
create policy product_images_read on public.product_images for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.status = 'active' or public.has_permission('products.manage'))));
create policy zones_read on public.delivery_zones for select using (active or public.has_permission('deliveries.manage'));
create policy zone_locations_read on public.delivery_zone_locations for select using (
  exists (select 1 from public.delivery_zones z where z.id = zone_id and (z.active or public.has_permission('deliveries.manage'))));
create policy rates_read on public.delivery_rates for select using (active or public.has_permission('deliveries.manage'));
create policy settings_read on public.business_settings for select using (is_public or public.has_permission('settings.manage'));
create policy availability_read on public.nutritionist_availability for select using (active or nutritionist_id = public.my_nutritionist_id() or public.has_permission('nutritionists.manage'));

-- admin-managed configuration (write)
grant insert, update, delete on public.nutritionist_categories, public.consultation_services, public.predefined_locations,
  public.consultation_packages, public.product_categories, public.products, public.product_images, public.delivery_zones,
  public.delivery_zone_locations, public.delivery_rates, public.business_settings, public.currencies to authenticated;
create policy categories_write on public.nutritionist_categories for all to authenticated using (public.has_permission('categories.manage')) with check (public.has_permission('categories.manage'));
create policy services_write on public.consultation_services for all to authenticated using (public.has_permission('services.manage')) with check (public.has_permission('services.manage'));
create policy locations_write on public.predefined_locations for all to authenticated using (public.has_permission('services.manage')) with check (public.has_permission('services.manage'));
create policy packages_write on public.consultation_packages for all to authenticated using (public.has_permission('services.manage')) with check (public.has_permission('services.manage'));
create policy product_categories_write on public.product_categories for all to authenticated using (public.has_permission('products.manage')) with check (public.has_permission('products.manage'));
create policy products_write on public.products for all to authenticated using (public.has_permission('products.manage')) with check (public.has_permission('products.manage'));
create policy product_images_write on public.product_images for all to authenticated using (public.has_permission('products.manage')) with check (public.has_permission('products.manage'));
create policy zones_write on public.delivery_zones for all to authenticated using (public.has_permission('deliveries.manage')) with check (public.has_permission('deliveries.manage'));
create policy zone_locations_write on public.delivery_zone_locations for all to authenticated using (public.has_permission('deliveries.manage')) with check (public.has_permission('deliveries.manage'));
create policy rates_write on public.delivery_rates for all to authenticated using (public.has_permission('deliveries.manage')) with check (public.has_permission('deliveries.manage'));
create policy settings_write on public.business_settings for all to authenticated using (public.has_permission('settings.manage')) with check (public.has_permission('settings.manage'));
create policy currencies_write on public.currencies for all to authenticated using (public.has_role('super_admin')) with check (public.has_role('super_admin'));
-- stock_on_hand is trigger-maintained: clients may not write it directly
revoke insert, update on public.products from authenticated;
grant insert (sku, slug, name, short_description, description, category_id, price, currency, ingredients, nutritional_info, low_stock_threshold, status) on public.products to authenticated;
grant update (sku, slug, name, short_description, description, category_id, price, currency, ingredients, nutritional_info, low_stock_threshold, status) on public.products to authenticated;

-- ---------- identity ----------
grant select on public.user_profiles, public.customers, public.roles, public.permissions, public.role_permissions, public.user_roles to authenticated;
grant update (full_name, phone, date_of_birth, gender, location, seeking_reason, avatar_path) on public.user_profiles to authenticated;
create policy profiles_self on public.user_profiles for select to authenticated using (id = auth.uid());
create policy profiles_admin on public.user_profiles for select to authenticated using (public.has_permission('users.manage') or public.has_permission('customers.view') or public.has_permission('nutritionists.manage'));
create policy profiles_nutritionist on public.user_profiles for select to authenticated using (public.nutritionist_has_customer(id));
create policy profiles_update_self on public.user_profiles for update to authenticated using (id = public.uid_active()) with check (id = public.uid_active());
create policy customers_self on public.customers for select to authenticated using (user_id = auth.uid());
create policy customers_admin on public.customers for select to authenticated using (public.has_permission('customers.view'));
create policy customers_nutritionist on public.customers for select to authenticated using (public.nutritionist_has_customer(user_id));
create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);
create policy user_roles_self on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_permission('users.manage'));
-- role grants and role↔permission matrix are changed only by the service role after a Super Admin check in the server layer
-- (and are audited by triggers).

-- ---------- nutritionists ----------
grant select on public.nutritionists, public.nutritionist_category_history to authenticated;
grant update (bio, photo_path, consultation_modes) on public.nutritionists to authenticated;
create policy nutritionists_self on public.nutritionists for select to authenticated using (user_id = auth.uid());
create policy nutritionists_admin on public.nutritionists for select to authenticated using (public.has_permission('nutritionists.manage'));
create policy nutritionists_update_self on public.nutritionists for update to authenticated using (user_id = public.uid_active()) with check (user_id = public.uid_active());
create policy category_history_admin on public.nutritionist_category_history for select to authenticated using (public.has_permission('nutritionists.manage'));
grant select on public.nutritionist_commission_rates to authenticated;
create policy commission_admin on public.nutritionist_commission_rates for select to authenticated using (public.has_permission('finance.view') or nutritionist_id = public.my_nutritionist_id());

grant insert, update, delete on public.nutritionist_availability, public.availability_exceptions to authenticated;
create policy availability_write on public.nutritionist_availability for all to authenticated
  using (nutritionist_id = public.my_nutritionist_id() or public.has_permission('nutritionists.manage'))
  with check (nutritionist_id = public.my_nutritionist_id() or public.has_permission('nutritionists.manage'));
grant select on public.availability_exceptions to authenticated;
create policy exceptions_all on public.availability_exceptions for all to authenticated
  using (nutritionist_id = public.my_nutritionist_id() or public.has_permission('nutritionists.manage'))
  with check (nutritionist_id = public.my_nutritionist_id() or public.has_permission('nutritionists.manage'));

-- ---------- appointments (reads only; writes happen via server RPCs / service role) ----------
grant select on public.appointments, public.appointment_locations, public.video_rooms, public.customer_packages, public.appointment_balances to authenticated;
create policy appointments_customer on public.appointments for select to authenticated using (customer_id = auth.uid());
create policy appointments_nutritionist on public.appointments for select to authenticated using (nutritionist_id = public.my_nutritionist_id());
create policy appointments_admin on public.appointments for select to authenticated using (public.has_permission('appointments.manage'));
create policy appt_loc_read on public.appointment_locations for select to authenticated using (exists (select 1 from public.appointments a where a.id = appointment_id));
create policy video_rooms_read on public.video_rooms for select to authenticated using (exists (select 1 from public.appointments a where a.id = appointment_id));
create policy packages_customer on public.customer_packages for select to authenticated using (customer_id = auth.uid() or nutritionist_id = public.my_nutritionist_id() or public.has_permission('appointments.manage'));

grant select on public.customer_assignments to authenticated;
create policy assignments_read on public.customer_assignments for select to authenticated
  using (customer_id = auth.uid() or nutritionist_id = public.my_nutritionist_id() or public.has_permission('customers.view'));

-- ---------- payments (read-only to clients) ----------
grant select on public.payments, public.payment_allocations, public.refunds, public.receipts to authenticated;
create policy payments_customer on public.payments for select to authenticated using (customer_id = auth.uid());
create policy payments_admin on public.payments for select to authenticated using (public.has_permission('payments.view'));
create policy allocations_read on public.payment_allocations for select to authenticated using (exists (select 1 from public.payments p where p.id = payment_id));
create policy refunds_read on public.refunds for select to authenticated using (exists (select 1 from public.payments p where p.id = payment_id) and (public.has_permission('refunds.manage') or public.has_permission('payments.view') or exists (select 1 from public.payments p where p.id = payment_id and p.customer_id = auth.uid())));
create policy receipts_read on public.receipts for select to authenticated using (exists (select 1 from public.payments p where p.id = payment_id));
-- payment_events: no client access at all (service role only)
grant select, insert, update, delete on public.expenses to authenticated;
create policy expenses_read on public.expenses for select to authenticated using (public.has_permission('finance.view') or public.has_permission('expenses.manage'));
create policy expenses_write on public.expenses for all to authenticated using (public.has_permission('expenses.manage')) with check (public.has_permission('expenses.manage'));

-- ---------- clinical ----------
grant select, insert on public.nutrition_assessments, public.assessment_documents to authenticated;
create policy assessments_customer_read on public.nutrition_assessments for select to authenticated using (customer_id = auth.uid());
create policy assessments_customer_insert on public.nutrition_assessments for insert to authenticated with check (customer_id = public.uid_active());
create policy assessments_nutritionist on public.nutrition_assessments for select to authenticated using (public.nutritionist_has_customer(customer_id));
create policy assessments_admin on public.nutrition_assessments for select to authenticated using (public.has_permission('customers.records.view'));
create policy adocs_customer_read on public.assessment_documents for select to authenticated using (customer_id = auth.uid());
create policy adocs_customer_insert on public.assessment_documents for insert to authenticated with check (customer_id = public.uid_active()
  and exists (select 1 from public.nutrition_assessments a where a.id = assessment_id and a.customer_id = customer_id));
create policy adocs_nutritionist on public.assessment_documents for select to authenticated using (public.nutritionist_has_customer(customer_id));
create policy adocs_admin on public.assessment_documents for select to authenticated using (public.has_permission('customers.records.view'));

grant select, insert, update on public.consultation_notes to authenticated;
create policy notes_nutritionist on public.consultation_notes for all to authenticated
  using (nutritionist_id = public.my_nutritionist_id())
  with check (nutritionist_id = public.my_nutritionist_id() and public.nutritionist_has_customer(customer_id));
create policy notes_admin on public.consultation_notes for select to authenticated using (public.has_permission('customers.records.view'));

grant select, insert, update on public.consultation_reports to authenticated;
grant select on public.report_versions to authenticated;
create policy reports_customer on public.consultation_reports for select to authenticated using (customer_id = auth.uid() and status = 'approved');   -- customers never see unapproved reports
create policy reports_nutritionist_read on public.consultation_reports for select to authenticated using (nutritionist_id = public.my_nutritionist_id());
create policy reports_nutritionist_insert on public.consultation_reports for insert to authenticated with check (nutritionist_id = public.my_nutritionist_id() and public.nutritionist_has_customer(customer_id));
create policy reports_nutritionist_update on public.consultation_reports for update to authenticated
  using (nutritionist_id = public.my_nutritionist_id() and status in ('draft','returned'))
  with check (nutritionist_id = public.my_nutritionist_id() and status in ('draft','submitted'));
create policy reports_admin_read on public.consultation_reports for select to authenticated using (public.has_permission('reports.approve'));
create policy reports_admin_update on public.consultation_reports for update to authenticated using (public.has_permission('reports.approve') and status = 'submitted') with check (public.has_permission('reports.approve'));
create policy report_versions_read on public.report_versions for select to authenticated using (
  exists (select 1 from public.consultation_reports r where r.id = report_id and (r.nutritionist_id = public.my_nutritionist_id() or public.has_permission('reports.approve'))));

grant select, insert, update, delete on public.meal_plans, public.meal_plan_items to authenticated;
create policy meal_plans_customer on public.meal_plans for select to authenticated using (customer_id = auth.uid() and status in ('active','completed'));
create policy meal_plans_nutritionist on public.meal_plans for all to authenticated
  using (nutritionist_id = public.my_nutritionist_id())
  with check (nutritionist_id = public.my_nutritionist_id() and public.nutritionist_has_customer(customer_id));
create policy meal_plans_admin on public.meal_plans for select to authenticated using (public.has_permission('customers.records.view'));
create policy meal_items_read on public.meal_plan_items for select to authenticated using (exists (select 1 from public.meal_plans m where m.id = meal_plan_id));
create policy meal_items_write on public.meal_plan_items for all to authenticated
  using (exists (select 1 from public.meal_plans m where m.id = meal_plan_id and m.nutritionist_id = public.my_nutritionist_id()))
  with check (exists (select 1 from public.meal_plans m where m.id = meal_plan_id and m.nutritionist_id = public.my_nutritionist_id()));

grant select, insert on public.progress_records to authenticated;
create policy progress_read on public.progress_records for select to authenticated using (customer_id = auth.uid() or public.nutritionist_has_customer(customer_id) or public.has_permission('customers.records.view'));
create policy progress_insert on public.progress_records for insert to authenticated with check (recorded_by = auth.uid() and (customer_id = public.uid_active() or public.nutritionist_has_customer(customer_id)));

grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
create policy conversations_read on public.conversations for select to authenticated using (customer_id = auth.uid() or nutritionist_id = public.my_nutritionist_id());
create policy conversations_insert on public.conversations for insert to authenticated with check (
  exists (select 1 from public.customer_assignments a where a.customer_id = conversations.customer_id and a.nutritionist_id = conversations.nutritionist_id and a.active)
  and (customer_id = public.uid_active() or nutritionist_id = public.my_nutritionist_id()));
create policy messages_read on public.messages for select to authenticated using (exists (select 1 from public.conversations c where c.id = conversation_id));
create policy messages_insert on public.messages for insert to authenticated with check (sender_id = public.uid_active() and exists (select 1 from public.conversations c where c.id = conversation_id));
create policy messages_mark_read on public.messages for update to authenticated using (sender_id <> auth.uid() and exists (select 1 from public.conversations c where c.id = conversation_id)) with check (sender_id <> auth.uid());

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- commerce ----------
grant select on public.orders, public.order_items, public.order_status_history to authenticated;
grant update (status, tracking_note) on public.orders to authenticated;
create policy orders_customer on public.orders for select to authenticated using (customer_id = auth.uid());
create policy orders_admin on public.orders for select to authenticated using (public.has_permission('orders.manage'));
create policy orders_admin_update on public.orders for update to authenticated using (public.has_permission('orders.manage')) with check (public.has_permission('orders.manage'));
create policy order_items_read on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy order_history_read on public.order_status_history for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));

grant select, insert on public.inventory_movements to authenticated;
create policy inventory_read on public.inventory_movements for select to authenticated using (public.has_permission('inventory.manage'));
create policy inventory_insert on public.inventory_movements for insert to authenticated with check (
  public.has_permission('inventory.manage') and created_by = auth.uid() and movement_type in ('stock_received','adjustment_in','adjustment_out'));
grant select on public.low_stock_products to authenticated;

grant select, insert, update, delete on public.carts, public.cart_items to authenticated;
create policy carts_own on public.carts for all to authenticated using (customer_id = auth.uid()) with check (customer_id = public.uid_active());
create policy cart_items_own on public.cart_items for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.customer_id = auth.uid()))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.customer_id = public.uid_active()));

-- ---------- audit ----------
grant select on public.audit_logs to authenticated;
create policy audit_read on public.audit_logs for select to authenticated using (public.has_permission('audit.view'));

grant execute on function public.has_permission(text), public.has_role(text), public.is_admin(), public.uid_active(), public.log_sensitive_access(text, text) to authenticated;
grant usage on schema public to anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;
