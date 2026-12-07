-- Reference/configuration data only (no people, products, transactions or statistics).
insert into public.currencies(code, name, minor_unit_exponent) values ('UGX','Ugandan Shilling',0);

insert into public.roles(key, label, is_admin, description) values
 ('super_admin','Super Admin / Business Owner',true,'Full access to every module, financial data, settings, permissions and audit logs'),
 ('premium_admin','Premium Admin',true,'Manages nutritionists, appointments, products and report approval'),
 ('operations_admin','Operations Admin',true,'Day-to-day operations; permissions configurable by the Super Admin'),
 ('nutritionist','Nutritionist',false,'Access limited to assigned customers'),
 ('customer','Customer',false,'Access limited to own records');

insert into public.permissions(key, label) values
 ('users.manage','Manage users and account status'),
 ('customers.view','View customer list and profiles'),
 ('customers.records.view','View sensitive customer health records'),
 ('nutritionists.manage','Create, edit, categorise and deactivate nutritionists'),
 ('categories.manage','Manage nutritionist categories and pricing'),
 ('services.manage','Manage consultation services, packages and meeting locations'),
 ('appointments.manage','View and manage all appointments and schedules'),
 ('reports.approve','Review, approve or return consultation reports'),
 ('products.manage','Manage products and catalogue'),
 ('inventory.manage','Manage stock and inventory movements'),
 ('orders.manage','Manage orders'),
 ('deliveries.manage','Manage delivery zones and rates'),
 ('payments.view','View payments and receipts'),
 ('refunds.manage','Approve and process refunds'),
 ('expenses.manage','Record business expenses'),
 ('finance.view','View financial reports'),
 ('settings.manage','Manage business settings'),
 ('audit.view','View audit logs');

-- Super Admin is implicitly granted everything in has_permission(). Defaults for other admin roles (editable by Super Admin):
insert into public.role_permissions(role_key, permission_key)
select 'premium_admin', k from unnest(array['customers.view','nutritionists.manage','categories.manage','services.manage','appointments.manage','reports.approve','products.manage','inventory.manage','orders.manage','deliveries.manage','payments.view']) k;
insert into public.role_permissions(role_key, permission_key)
select 'operations_admin', k from unnest(array['customers.view','appointments.manage','orders.manage','deliveries.manage','payments.view','products.manage','inventory.manage']) k;

-- Initial business values (editable by admins; NOT hardcoded in application logic). target_count = intended team size.
insert into public.nutritionist_categories(key, name, description, consultation_fee, target_count, sort_order) values
 ('premium','Premium','Specialized consultations delivered by nutritionists with extensive experience and advanced qualifications.',100000,4,1),
 ('classic','Classic','Standard professional nutrition consultations.',60000,5,2),
 ('ordinary','Ordinary','Basic nutrition guidance and consultations.',30000,4,3);

insert into public.consultation_services(key, name, description, duration_minutes, is_follow_up, sort_order) values
 ('initial','Initial Consultation','First nutrition consultation including review of your assessment.',45,false,1),
 ('follow_up','Follow-up Consultation','Review progress and adjust your plan.',30,true,2);

insert into public.consultation_packages(name, description, session_count, interval_days, expiry_days) values
 ('Four Weekly Consultations','A package of four weekly consultations with your chosen nutritionist.',4,7,null);

insert into public.product_categories(slug, name, sort_order) values
 ('supplements','Supplements',1),('weight-management','Weight Management',2),('sports-nutrition','Sports Nutrition',3),('general-wellness','General Wellness',4);

insert into public.business_settings(key, value, description, is_public) values
 ('booking.deposit_percent','50','Percentage of the consultation fee payable to confirm a booking',true),
 ('booking.cancellation_window_hours','24','Minimum notice for free cancellation / rescheduling',true),
 ('booking.hold_minutes','15','Minutes a pending-payment slot is held before release',false),
 ('booking.reminder_lead_minutes','60','Minutes before an appointment that the email reminder is sent',false),
 ('video.access_opens_minutes_before','10','Minutes before start that the video room opens',false),
 ('video.access_closes_minutes_after','15','Minutes after end that the video room closes',false),
 ('business.timezone','"Africa/Kampala"','Business timezone',true),
 ('business.default_currency','"UGX"','Default currency',true),
 ('site.contact','{"email":null,"phone":null,"whatsapp":null,"address":null,"hours":null}','Public contact details — edit in Settings',true),
 ('site.about','{"headline":"About Diet Aid Nutrition Consultants","body":null}','About page content — edit in Settings',true),
 ('site.faqs','[]','Frequently asked questions — add via Settings',true),
 ('site.testimonials','[]','Customer testimonials — only add real, consented testimonials',true);

insert into storage.buckets(id, name, public) values
 ('nutritionist-photos','nutritionist-photos',true),
 ('product-images','product-images',true),
 ('assessment-documents','assessment-documents',false),
 ('reports','reports',false),
 ('receipts','receipts',false),
 ('avatars','avatars',false)
on conflict (id) do nothing;

-- Storage policies. Private paths are prefixed "<customer_user_id>/…".
create policy "public read nutritionist photos" on storage.objects for select using (bucket_id in ('nutritionist-photos','product-images'));
create policy "admins write public media" on storage.objects for all to authenticated
  using (bucket_id in ('nutritionist-photos','product-images') and (public.has_permission('nutritionists.manage') or public.has_permission('products.manage')))
  with check (bucket_id in ('nutritionist-photos','product-images') and (public.has_permission('nutritionists.manage') or public.has_permission('products.manage')));
create policy "customer own private files" on storage.objects for all to authenticated
  using (bucket_id in ('assessment-documents','avatars') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('assessment-documents','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "nutritionist reads assigned customer docs" on storage.objects for select to authenticated
  using (bucket_id = 'assessment-documents' and public.nutritionist_has_customer(((storage.foldername(name))[1])::uuid));
create policy "admins read customer docs" on storage.objects for select to authenticated
  using (bucket_id in ('assessment-documents','reports','receipts') and public.has_permission('customers.records.view'));
create policy "customer reads own reports and receipts" on storage.objects for select to authenticated
  using (bucket_id in ('reports','receipts') and (storage.foldername(name))[1] = auth.uid()::text);
