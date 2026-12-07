-- Assessments, consultations, reports, meal plans, progress, messaging, notifications

create type public.activity_level as enum ('sedentary','light','moderate','active','very_active');

create table public.nutrition_assessments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(user_id) on delete cascade,
  weight_kg numeric(5,1) check (weight_kg between 10 and 400),
  height_cm numeric(5,1) check (height_cm between 50 and 260),
  dietary_preferences text[] not null default '{}',
  allergies text,
  activity_level public.activity_level,
  health_goals text,
  dietary_habits text,
  medical_history text,
  lifestyle text,
  notes text,
  created_at timestamptz not null default now()
);
create index assessments_customer_idx on public.nutrition_assessments(customer_id, created_at desc);

create table public.assessment_documents (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.nutrition_assessments(id) on delete cascade,
  customer_id uuid not null references public.customers(user_id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now()
);

-- Private working notes: never visible to the customer.
create table public.consultation_notes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  nutritionist_id uuid not null references public.nutritionists(id),
  customer_id uuid not null references public.customers(user_id),
  assessment_id uuid references public.nutrition_assessments(id),
  private_notes text,
  recommendations text,
  follow_up_instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (appointment_id)
);
create trigger trg_notes_updated before update on public.consultation_notes for each row execute function public.set_updated_at();

create table public.consultation_reports (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  customer_id uuid not null references public.customers(user_id),
  nutritionist_id uuid not null references public.nutritionists(id),
  status public.report_status not null default 'draft',
  content jsonb not null default '{}'::jsonb,   -- findings, observations, recommendations, goals, follow-up
  version int not null default 1,
  return_reason text,
  submitted_at timestamptz,
  reviewed_by uuid references public.user_profiles(id),
  approved_at timestamptz,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_reports_updated before update on public.consultation_reports for each row execute function public.set_updated_at();

create table public.report_versions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.consultation_reports(id) on delete cascade,
  version int not null,
  status public.report_status not null,
  content jsonb not null,
  changed_by uuid,
  note text,
  created_at timestamptz not null default now(),
  unique (report_id, version)
);

-- Workflow guard: nutritionists may draft/submit; only holders of reports.approve may approve or return.
create or replace function public.guard_report_transition() returns trigger language plpgsql security definer set search_path = public as $$
declare approver boolean := public.has_permission('reports.approve'); acting uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Reports must start as draft'; end if;
    return new;
  end if;
  if old.status = 'approved' and new.content is distinct from old.content then
    raise exception 'Approved reports are immutable; return to revision first';
  end if;
  if new.status is distinct from old.status then
    if new.status in ('approved','returned') then
      if not approver and acting is not null then raise exception 'Only an authorised administrator can approve or return a report'; end if;
      if old.status <> 'submitted' then raise exception 'Only submitted reports can be %', new.status; end if;
      new.reviewed_by := acting;
      if new.status = 'approved' then new.approved_at := now(); new.return_reason := null; end if;
      if new.status = 'returned' and coalesce(trim(new.return_reason), '') = '' then raise exception 'A reason is required when returning a report'; end if;
    elsif new.status = 'submitted' then
      if old.status not in ('draft','returned') then raise exception 'Invalid transition % -> submitted', old.status; end if;
      new.submitted_at := now();
    elsif new.status = 'draft' and old.status <> 'returned' then raise exception 'Invalid transition % -> draft', old.status;
    end if;
  end if;
  if new.content is distinct from old.content or new.status is distinct from old.status then
    new.version := old.version + 1;
  end if;
  return new;
end $$;
create trigger trg_guard_report before insert or update on public.consultation_reports for each row execute function public.guard_report_transition();
create or replace function public.snapshot_report_version() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.version is distinct from old.version then
    insert into public.report_versions(report_id, version, status, content, changed_by, note)
    values (new.id, new.version, new.status, new.content, auth.uid(), new.return_reason);
  end if;
  return new;
end $$;
create trigger trg_snapshot_report after insert or update on public.consultation_reports for each row execute function public.snapshot_report_version();
create trigger audit_reports after insert or update or delete on public.consultation_reports for each row execute function public.audit_row_change('id');

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(user_id),
  nutritionist_id uuid not null references public.nutritionists(id),
  appointment_id uuid references public.appointments(id),
  title text not null,
  status public.meal_plan_status not null default 'draft',
  start_date date,
  end_date date,
  goals text,
  dietary_instructions text,
  recommendations text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index meal_plans_customer_idx on public.meal_plans(customer_id, created_at desc);
create trigger trg_meal_plans_updated before update on public.meal_plans for each row execute function public.set_updated_at();
create table public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 366),
  meal_type text not null check (meal_type in ('breakfast','morning_snack','lunch','afternoon_snack','dinner','evening_snack','other')),
  food_items text not null,
  portion text,
  notes text,
  sort_order int not null default 0
);
create index meal_plan_items_plan_idx on public.meal_plan_items(meal_plan_id, day_index, sort_order);
create trigger audit_meal_plans after insert or update or delete on public.meal_plans for each row execute function public.audit_row_change('id');

create table public.progress_records (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(user_id) on delete cascade,
  recorded_on date not null default current_date,
  weight_kg numeric(5,1) check (weight_kg between 10 and 400),
  height_cm numeric(5,1) check (height_cm between 50 and 260),
  measurements jsonb not null default '{}'::jsonb,   -- e.g. {"waist_cm": 80}
  goal text,
  observation text,
  recorded_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);
create index progress_customer_idx on public.progress_records(customer_id, recorded_on);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(user_id) on delete cascade,
  nutritionist_id uuid not null references public.nutritionists(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  unique (customer_id, nutritionist_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.user_profiles(id),
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_conversation_idx on public.messages(conversation_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  email_sent_at timestamptz,
  dedupe_key text,            -- prevents duplicate notifications when provider callbacks are retried
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe_key on public.notifications(user_id, dedupe_key) where dedupe_key is not null;
create index notifications_user_idx on public.notifications(user_id, created_at desc);
