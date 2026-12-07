-- Diet Aid Nutrition Consultants — core schema (identity, roles, categories, nutritionists, settings, audit)
-- Money convention: bigint "minor units" per currencies.minor_unit_exponent (UGX exponent = 0).
create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create extension if not exists citext;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- enums ----------
create type public.user_status as enum ('active','suspended','deactivated');
create type public.consultation_mode as enum ('online_video','telephone','physical');
create type public.appointment_status as enum ('pending_payment','confirmed','balance_due','completed','cancelled','rescheduled','no_show');
create type public.payment_status as enum ('pending','successful','failed','refunded','partially_refunded');
create type public.payment_method as enum ('mtn_mobile_money','airtel_money','bank','merchant_code','card');
create type public.allocation_kind as enum ('consultation_deposit','consultation_balance','product','delivery');
create type public.report_status as enum ('draft','submitted','returned','approved');
create type public.meal_plan_status as enum ('draft','active','completed','archived');
create type public.product_status as enum ('draft','active','inactive');
create type public.order_status as enum ('pending','confirmed','processing','dispatched','delivered','cancelled','refunded');
create type public.fulfilment_type as enum ('delivery','collection');
create type public.inventory_movement_type as enum ('stock_received','sale','adjustment_in','adjustment_out','return');
create type public.refund_status as enum ('requested','approved','processed','rejected');

-- ---------- currencies ----------
create table public.currencies (
  code char(3) primary key,
  name text not null,
  minor_unit_exponent smallint not null default 0 check (minor_unit_exponent between 0 and 4),
  active boolean not null default true
);

-- ---------- identity ----------
create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext not null,
  full_name text not null check (length(trim(full_name)) > 1),
  phone text,
  date_of_birth date check (date_of_birth is null or date_of_birth < current_date),
  gender text check (gender in ('female','male','other','prefer_not_to_say')),
  location text,
  seeking_reason text,
  avatar_path text,
  status public.user_status not null default 'active',
  consent_version text,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index user_profiles_email_key on public.user_profiles (email);
create trigger trg_user_profiles_updated before update on public.user_profiles for each row execute function public.set_updated_at();

create table public.customers (
  user_id uuid primary key references public.user_profiles(id) on delete cascade,
  customer_no bigint generated always as identity unique,
  created_at timestamptz not null default now()
);

-- ---------- roles & permissions (configurable; separate from nutritionist categories) ----------
create table public.roles (
  key text primary key,
  label text not null,
  is_admin boolean not null default false,
  description text
);
create table public.permissions (
  key text primary key,
  label text not null,
  description text
);
create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);
create table public.user_roles (
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  role_key text not null references public.roles(key),
  granted_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role_key)
);
create index user_roles_role_idx on public.user_roles(role_key);

-- ---------- nutritionist categories & profiles ----------
create table public.nutritionist_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]+$'),
  name text not null,
  description text,
  consultation_fee bigint not null check (consultation_fee >= 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  target_count int check (target_count is null or target_count >= 0),
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_categories_updated before update on public.nutritionist_categories for each row execute function public.set_updated_at();

create table public.nutritionists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.user_profiles(id) on delete restrict,
  category_id uuid not null references public.nutritionist_categories(id),       -- exactly one category
  qualifications text not null,
  years_experience smallint not null check (years_experience between 0 and 70),
  specializations text[] not null default '{}',
  bio text,
  photo_path text,
  consultation_modes public.consultation_mode[] not null default '{online_video}' check (cardinality(consultation_modes) > 0),
  timezone text not null default 'Africa/Kampala',
  qualifications_verified_by uuid references public.user_profiles(id),
  qualifications_verified_at timestamptz,
  is_listed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index nutritionists_category_idx on public.nutritionists(category_id);
create trigger trg_nutritionists_updated before update on public.nutritionists for each row execute function public.set_updated_at();

create table public.nutritionist_category_history (
  id bigint generated always as identity primary key,
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  from_category_id uuid references public.nutritionist_categories(id),
  to_category_id uuid not null references public.nutritionist_categories(id),
  changed_by uuid,
  changed_at timestamptz not null default now()
);

-- Commission architecture only (no payouts in release 1)
create table public.nutritionist_commission_rates (
  id uuid primary key default gen_random_uuid(),
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  percent numeric(5,2) not null check (percent between 0 and 100),
  effective_from date not null default current_date,
  created_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- settings ----------
create table public.business_settings (
  key text primary key,
  value jsonb not null,
  description text,
  is_public boolean not null default false,
  updated_by uuid references public.user_profiles(id),
  updated_at timestamptz not null default now()
);

-- ---------- audit ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  old_data jsonb,
  new_data jsonb,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);
create index audit_logs_actor_idx on public.audit_logs(actor_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

-- ---------- identity helper functions (used by RLS) ----------
-- Returns the caller's id only if their account is active (deactivated/suspended users lose all access).
create or replace function public.uid_active() returns uuid language sql stable security definer set search_path = public as $$
  select p.id from public.user_profiles p where p.id = auth.uid() and p.status = 'active'
$$;
create or replace function public.has_role(r text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles ur where ur.user_id = public.uid_active() and ur.role_key = r)
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles ur join public.roles r on r.key = ur.role_key
                 where ur.user_id = public.uid_active() and r.is_admin)
$$;
create or replace function public.has_permission(p text) returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('super_admin') or exists (
    select 1 from public.user_roles ur join public.role_permissions rp on rp.role_key = ur.role_key
    where ur.user_id = public.uid_active() and rp.permission_key = p)
$$;
create or replace function public.my_nutritionist_id() returns uuid language sql stable security definer set search_path = public as $$
  select n.id from public.nutritionists n where n.user_id = public.uid_active()
$$;

-- ---------- audit trigger ----------
create or replace function public.audit_row_change() returns trigger language plpgsql security definer set search_path = public as $$
declare pk text := coalesce(tg_argv[0], 'id'); rec jsonb; old_j jsonb; new_j jsonb;
begin
  if tg_op = 'DELETE' then old_j := to_jsonb(old); rec := old_j;
  elsif tg_op = 'UPDATE' then
    old_j := to_jsonb(old); new_j := to_jsonb(new); rec := new_j;
    if old_j = new_j then return new; end if;
  else new_j := to_jsonb(new); rec := new_j; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name, rec->>pk, old_j, new_j);
  return coalesce(new, old);
end $$;

-- Explicit audit entry for service-role (server) actions and sensitive reads.
create or replace function public.write_audit(p_actor uuid, p_action text, p_entity text, p_entity_id text, p_meta jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, meta) values (p_actor, p_action, p_entity, p_entity_id, p_meta)
$$;
create or replace function public.log_sensitive_access(p_entity text, p_entity_id text) returns void
language sql security definer set search_path = public as $$
  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  select public.uid_active(), 'sensitive_read', p_entity, p_entity_id where public.uid_active() is not null
$$;
revoke all on function public.write_audit(uuid, text, text, text, jsonb) from public;

create trigger audit_user_profiles after insert or update or delete on public.user_profiles for each row execute function public.audit_row_change('id');
create trigger audit_user_roles after insert or update or delete on public.user_roles for each row execute function public.audit_row_change('user_id');
create trigger audit_role_permissions after insert or delete on public.role_permissions for each row execute function public.audit_row_change('role_key');
create trigger audit_categories after insert or update or delete on public.nutritionist_categories for each row execute function public.audit_row_change('id');
create trigger audit_nutritionists after insert or update or delete on public.nutritionists for each row execute function public.audit_row_change('id');
create trigger audit_settings after insert or update or delete on public.business_settings for each row execute function public.audit_row_change('key');

-- track category changes
create or replace function public.track_category_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.nutritionist_category_history(nutritionist_id, from_category_id, to_category_id, changed_by) values (new.id, null, new.category_id, auth.uid());
  elsif new.category_id is distinct from old.category_id then
    insert into public.nutritionist_category_history(nutritionist_id, from_category_id, to_category_id, changed_by) values (new.id, old.category_id, new.category_id, auth.uid());
  end if;
  return new;
end $$;
create trigger trg_track_category after insert or update on public.nutritionists for each row execute function public.track_category_change();

-- ---------- signup: create profile + customer role. Role escalation is impossible from client metadata. ----------
-- Only raw_app_meta_data (settable by the service role / admin API only) may mark an account as provisioned.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  provisioned boolean := coalesce((new.raw_app_meta_data ->> 'provisioned')::boolean, false);
begin
  if not provisioned and coalesce(meta ->> 'consent_accepted', 'false') <> 'true' then
    raise exception 'Privacy consent is required to register';
  end if;
  insert into public.user_profiles(id, email, full_name, phone, date_of_birth, gender, location, seeking_reason, consent_version, consent_at)
  values (new.id, new.email,
          coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1)),
          nullif(meta ->> 'phone', ''), nullif(meta ->> 'date_of_birth', '')::date,
          nullif(meta ->> 'gender', ''), nullif(meta ->> 'location', ''), nullif(meta ->> 'seeking_reason', ''),
          case when provisioned then null else coalesce(meta ->> 'consent_version', '1') end,
          case when provisioned then null else now() end);
  if not provisioned then
    insert into public.user_roles(user_id, role_key) values (new.id, 'customer');
    insert into public.customers(user_id) values (new.id);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
