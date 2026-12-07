-- GoTrue inserts auth.users BEFORE app_metadata is applied, so the INSERT trigger cannot rely on app_metadata.
-- New rule: only an account that records privacy consent (user_metadata.consent_accepted = 'true') becomes a customer.
-- Any other account (e.g. a nutritionist/admin created through the admin API) gets an inert profile with NO role;
-- roles are granted afterwards by SECURITY DEFINER admin functions / the service role. Nothing in client-supplied
-- metadata can ever grant anything other than the customer role.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  consented boolean := coalesce(meta ->> 'consent_accepted', 'false') = 'true';
begin
  insert into public.user_profiles(id, email, full_name, phone, date_of_birth, gender, location, seeking_reason, consent_version, consent_at)
  values (new.id, new.email,
          coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
          nullif(meta ->> 'phone', ''), nullif(meta ->> 'date_of_birth', '')::date,
          nullif(meta ->> 'gender', ''), nullif(meta ->> 'location', ''), nullif(meta ->> 'seeking_reason', ''),
          case when consented then coalesce(meta ->> 'consent_version', '1') end,
          case when consented then now() end);
  if consented then
    insert into public.user_roles(user_id, role_key) values (new.id, 'customer');
    insert into public.customers(user_id) values (new.id);
  end if;
  return new;
end $$;
