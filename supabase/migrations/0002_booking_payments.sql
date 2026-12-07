-- Scheduling, appointments, packages, payments, refunds, expenses

create table public.consultation_services (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]+$'),
  name text not null,
  description text,
  duration_minutes int not null check (duration_minutes between 10 and 240),
  is_follow_up boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_services_updated before update on public.consultation_services for each row execute function public.set_updated_at();

create table public.nutritionist_availability (
  id uuid primary key default gen_random_uuid(),
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),  -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  slot_minutes int not null default 15 check (slot_minutes between 5 and 120),
  active boolean not null default true,
  check (end_time > start_time)
);
create index availability_nutritionist_idx on public.nutritionist_availability(nutritionist_id, weekday);

create type public.exception_kind as enum ('break','blocked','leave');
create table public.availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  kind public.exception_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index exceptions_nutritionist_idx on public.availability_exceptions using gist (nutritionist_id, tstzrange(starts_at, ends_at));

-- Predefined meeting places for physical consultations (admin-managed)
create table public.predefined_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  directions text,
  contact_details text,
  instructions text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Packages (e.g. four weekly consultations). Expiry is business-approved config: null = no expiry.
create table public.consultation_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  session_count int not null check (session_count > 0),
  interval_days int not null default 7 check (interval_days > 0),
  expiry_days int check (expiry_days is null or expiry_days > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.customer_packages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(user_id),
  package_id uuid not null references public.consultation_packages(id),
  nutritionist_id uuid not null references public.nutritionists(id),
  sessions_total int not null check (sessions_total > 0),
  sessions_used int not null default 0,
  price_minor bigint not null check (price_minor >= 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  purchased_at timestamptz not null default now(),
  expires_at timestamptz,
  status text not null default 'pending_payment' check (status in ('pending_payment','active','completed','expired','cancelled')),
  check (sessions_used between 0 and sessions_total)
);
create index customer_packages_customer_idx on public.customer_packages(customer_id);

create sequence public.appointment_ref_seq;
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('APT-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.appointment_ref_seq')::text, 5, '0')),
  customer_id uuid not null references public.customers(user_id),
  nutritionist_id uuid not null references public.nutritionists(id),
  category_id uuid not null references public.nutritionist_categories(id),   -- snapshot at booking
  service_id uuid not null references public.consultation_services(id),
  mode public.consultation_mode not null,
  status public.appointment_status not null default 'pending_payment',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  duration_minutes int not null check (duration_minutes > 0),
  -- price snapshot: later category price changes never alter an existing booking
  price_minor bigint not null check (price_minor >= 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  deposit_percent numeric(5,2) not null check (deposit_percent between 0 and 100),
  deposit_minor bigint not null check (deposit_minor >= 0),
  contact_phone text,
  customer_notes text,
  package_id uuid references public.customer_packages(id),
  rescheduled_from_id uuid references public.appointments(id),
  hold_expires_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.user_profiles(id),
  cancel_reason text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  period tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  check (ends_at > starts_at),
  check (deposit_minor <= price_minor),
  -- Core protection: two live bookings can never overlap for one nutritionist, enforced by the database itself.
  constraint appointments_no_overlap exclude using gist (nutritionist_id with =, period with &&)
    where (status in ('pending_payment','confirmed','balance_due','completed'))
);
create index appointments_customer_idx on public.appointments(customer_id, starts_at desc);
create index appointments_nutritionist_idx on public.appointments(nutritionist_id, starts_at);
create index appointments_status_idx on public.appointments(status, starts_at);
create trigger trg_appointments_updated before update on public.appointments for each row execute function public.set_updated_at();

create table public.appointment_locations (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  predefined_location_id uuid references public.predefined_locations(id),
  name text,
  address text not null,
  directions text,
  contact_details text,
  instructions text
);

create table public.video_rooms (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  provider text not null,
  room_name text not null unique,
  access_opens_at timestamptz not null,
  access_closes_at timestamptz not null,
  recording_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  check (access_closes_at > access_opens_at)
);

-- Which customers a nutritionist may see. Created on confirmed booking, or explicitly granted by an admin.
create table public.customer_assignments (
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  customer_id uuid not null references public.customers(user_id) on delete cascade,
  source text not null default 'booking' check (source in ('booking','admin_grant')),
  active boolean not null default true,
  granted_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now(),
  primary key (nutritionist_id, customer_id)
);
create index customer_assignments_customer_idx on public.customer_assignments(customer_id);

create or replace function public.nutritionist_has_customer(c uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.customer_assignments a
                 where a.customer_id = c and a.active and a.nutritionist_id = public.my_nutritionist_id())
$$;

-- ---------- payments ----------
create sequence public.payment_ref_seq;
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('PAY-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.payment_ref_seq')::text, 6, '0')),
  customer_id uuid not null references public.customers(user_id),
  provider text not null,
  provider_reference text,
  method public.payment_method,
  status public.payment_status not null default 'pending',
  amount bigint not null check (amount > 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  initiated_at timestamptz not null default now(),
  paid_at timestamptz,
  verified_at timestamptz,          -- set only after server-side verification with the provider
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'successful' or (verified_at is not null and paid_at is not null))
);
create unique index payments_provider_ref_key on public.payments(provider, provider_reference) where provider_reference is not null;
create index payments_customer_idx on public.payments(customer_id, created_at desc);
create index payments_status_idx on public.payments(status, paid_at);
create trigger trg_payments_updated before update on public.payments for each row execute function public.set_updated_at();

-- Raw provider callbacks. Unique (provider, event_id) makes repeated/delayed callbacks idempotent.
create table public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_id text not null,
  payment_id uuid references public.payments(id),
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  kind public.allocation_kind not null,
  appointment_id uuid references public.appointments(id),
  order_id uuid,   -- FK added in commerce migration
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  check ((kind in ('consultation_deposit','consultation_balance') and appointment_id is not null and order_id is null)
      or (kind in ('product','delivery') and order_id is not null and appointment_id is null))
);
create index allocations_payment_idx on public.payment_allocations(payment_id);
create index allocations_appointment_idx on public.payment_allocations(appointment_id);
create index allocations_order_idx on public.payment_allocations(order_id);
-- one deposit and one balance allocation can be successful per appointment: enforced in application RPCs; here we cap sums.
create or replace function public.check_allocation_total() returns trigger language plpgsql as $$
declare total bigint; pay bigint;
begin
  select coalesce(sum(amount),0) into total from public.payment_allocations where payment_id = new.payment_id;
  select amount into pay from public.payments where id = new.payment_id;
  if total > pay then raise exception 'Allocations (%) exceed payment amount (%)', total, pay; end if;
  return new;
end $$;
create trigger trg_allocation_total after insert or update on public.payment_allocations
  for each row execute function public.check_allocation_total();

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id),
  allocation_id uuid references public.payment_allocations(id),
  amount bigint not null check (amount > 0),
  reason text not null,
  status public.refund_status not null default 'requested',
  requested_by uuid references public.user_profiles(id),
  approved_by uuid references public.user_profiles(id),
  provider_reference text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds(payment_id);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.payments(id),
  receipt_no text not null unique,
  storage_path text,
  issued_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  description text not null,
  amount bigint not null check (amount > 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  incurred_on date not null default current_date,
  recorded_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);

-- Appointment balance view (derived from allocations on SUCCESSFUL payments only; pending is never revenue)
create view public.appointment_balances with (security_invoker = true) as
select a.id as appointment_id, a.price_minor,
       coalesce(sum(pa.amount) filter (where p.status in ('successful','partially_refunded')), 0) as paid_minor,
       a.price_minor - coalesce(sum(pa.amount) filter (where p.status in ('successful','partially_refunded')), 0) as balance_minor
from public.appointments a
left join public.payment_allocations pa on pa.appointment_id = a.id and pa.kind in ('consultation_deposit','consultation_balance')
left join public.payments p on p.id = pa.payment_id
group by a.id;

create trigger audit_appointments after insert or update or delete on public.appointments for each row execute function public.audit_row_change('id');
create trigger audit_payments after insert or update or delete on public.payments for each row execute function public.audit_row_change('id');
create trigger audit_refunds after insert or update or delete on public.refunds for each row execute function public.audit_row_change('id');
create trigger audit_assignments after insert or update or delete on public.customer_assignments for each row execute function public.audit_row_change('customer_id');
create trigger audit_expenses after insert or update or delete on public.expenses for each row execute function public.audit_row_change('id');
