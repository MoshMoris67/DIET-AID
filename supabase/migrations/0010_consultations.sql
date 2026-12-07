-- Stage 3: consultation lifecycle, clinical record integrity, report/meal-plan notifications.

-- Clinical rows must be consistent with the appointment they reference (no cross-linking customers or nutritionists).
create or replace function public.validate_clinical_links() returns trigger language plpgsql security definer set search_path = public as $$
declare a record;
begin
  if new.appointment_id is null then return new; end if;
  select customer_id, nutritionist_id into a from public.appointments where id = new.appointment_id;
  if not found or a.customer_id <> new.customer_id or a.nutritionist_id <> new.nutritionist_id then
    raise exception 'Appointment does not match this customer and nutritionist';
  end if;
  return new;
end $$;
create trigger trg_notes_links before insert or update of appointment_id, customer_id, nutritionist_id on public.consultation_notes for each row execute function public.validate_clinical_links();
create trigger trg_reports_links before insert or update of appointment_id, customer_id, nutritionist_id on public.consultation_reports for each row execute function public.validate_clinical_links();
create trigger trg_meal_plans_links before insert or update of appointment_id, customer_id, nutritionist_id on public.meal_plans for each row execute function public.validate_clinical_links();
create trigger audit_notes after insert or update or delete on public.consultation_notes for each row execute function public.audit_row_change('id');
create trigger audit_progress after insert or update or delete on public.progress_records for each row execute function public.audit_row_change('id');

-- Nutritionist (or admin) closes a consultation after it has started.
create or replace function public.finish_consultation(p_id uuid, p_outcome text) returns void language plpgsql security definer set search_path = public as $$
declare a record; mine uuid := public.my_nutritionist_id();
begin
  if p_outcome not in ('completed','no_show') then raise exception 'invalid outcome'; end if;
  select * into a from public.appointments where id = p_id for update;
  if not found or not ((mine is not null and a.nutritionist_id = mine) or public.has_permission('appointments.manage')) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if a.status not in ('confirmed','balance_due') then raise exception 'not_open'; end if;
  if a.starts_at > now() then raise exception 'not_started'; end if;
  update public.appointments set status = p_outcome::public.appointment_status, completed_at = case when p_outcome = 'completed' then now() end where id = p_id;
  if p_outcome = 'no_show' then
    perform public.notify(a.customer_id, 'no_show', 'Missed appointment', 'You missed appointment ' || a.reference || '. Please contact us to rebook.', '/account/appointments/' || a.id, 'noshow:' || a.id);
  end if;
end $$;

-- Reports: tell the right people at each workflow step.
create or replace function public.notify_report_change() returns trigger language plpgsql security definer set search_path = public as $$
declare approver record; nut_user uuid; tag text := 'report:' || new.id || ':v' || new.version;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  select user_id into nut_user from public.nutritionists where id = new.nutritionist_id;
  if new.status = 'submitted' then
    for approver in select distinct ur.user_id from public.user_roles ur
        where ur.role_key = 'super_admin' or exists (select 1 from public.role_permissions rp where rp.role_key = ur.role_key and rp.permission_key = 'reports.approve') loop
      perform public.notify(approver.user_id, 'report_submitted', 'Report awaiting approval', 'A consultation report was submitted for review.', '/admin/reports', tag);
    end loop;
  elsif new.status = 'approved' then
    perform public.notify(new.customer_id, 'report_approved', 'Your consultation report is ready', 'Your report has been approved and can be downloaded.', '/account/reports', tag);
    perform public.notify(nut_user, 'report_approved', 'Report approved', 'Your consultation report was approved and released to the customer.', '/nutritionist/reports', tag);
  elsif new.status = 'returned' then
    perform public.notify(nut_user, 'report_returned', 'Report returned for revision', coalesce(new.return_reason, 'Please revise and resubmit.'), '/nutritionist/reports', tag);
  end if;
  return new;
end $$;
create trigger trg_report_notify after update of status on public.consultation_reports for each row execute function public.notify_report_change();

create or replace function public.notify_meal_plan_active() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    perform public.notify(new.customer_id, 'meal_plan', 'A new meal plan is available', new.title, '/account/meal-plans', 'plan:' || new.id);
  end if;
  return new;
end $$;
create trigger trg_meal_plan_notify after insert or update of status on public.meal_plans for each row execute function public.notify_meal_plan_active();

revoke execute on function public.finish_consultation(uuid, text) from public, anon;
grant execute on function public.finish_consultation(uuid, text) to authenticated, service_role;
