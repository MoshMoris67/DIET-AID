-- Stage 5: secure video-room access, one-to-one messaging, notification helpers.

insert into public.permissions(key, label) values ('video.join', 'Join any video consultation (explicit authorisation; Super Admin always)') on conflict do nothing;
insert into public.business_settings(key, value, description, is_public) values
 ('video.require_full_payment','true','Customers must have paid the full consultation fee before joining the video room',true)
on conflict (key) do nothing;

-- Single source of truth for "may this user enter this appointment's room right now?"
create or replace function public.video_room_access(p_appointment uuid)
returns table (allowed boolean, reason text, role text, opens_at timestamptz, closes_at timestamptz, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.uid_active(); a record; r text; paid bigint; o timestamptz; c timestamptz;
begin
  select * into a from public.appointments where id = p_appointment;
  if me is null or not found then return query select false, 'not_authorised', null::text, null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz; return; end if;
  if a.customer_id = me then r := 'customer';
  elsif a.nutritionist_id = public.my_nutritionist_id() then r := 'nutritionist';
  elsif public.has_permission('video.join') then r := 'admin';
  else return query select false, 'not_authorised', null::text, null::timestamptz, null::timestamptz, null::timestamptz, null::timestamptz; return; end if;
  o := a.starts_at - make_interval(mins => public.setting_num('video.access_opens_minutes_before', 10)::int);
  c := a.ends_at + make_interval(mins => public.setting_num('video.access_closes_minutes_after', 15)::int);
  if a.mode <> 'online_video' then return query select false, 'not_video', r, o, c, a.starts_at, a.ends_at; return; end if;
  if a.status not in ('confirmed','balance_due','completed') then return query select false, 'not_active', r, o, c, a.starts_at, a.ends_at; return; end if;
  if now() < o then return query select false, 'too_early', r, o, c, a.starts_at, a.ends_at; return; end if;
  if now() > c then return query select false, 'closed', r, o, c, a.starts_at, a.ends_at; return; end if;
  if r = 'customer' and coalesce((select value #>> '{}' from public.business_settings where key = 'video.require_full_payment'), 'true') = 'true' then
    select coalesce(sum(pa.amount), 0) into paid from public.payment_allocations pa join public.payments p on p.id = pa.payment_id
      where pa.appointment_id = a.id and p.status in ('successful','partially_refunded') and pa.kind in ('consultation_deposit','consultation_balance');
    if paid < a.price_minor then return query select false, 'balance_unpaid', r, o, c, a.starts_at, a.ends_at; return; end if;
  end if;
  return query select true, 'ok', r, o, c, a.starts_at, a.ends_at;
end $$;

-- Server (service role) records the room once; recording stays disabled.
create or replace function public.register_video_room(p_appointment uuid, p_provider text, p_room text) returns text
language plpgsql security definer set search_path = public as $$
declare a record; existing text;
begin
  select * into a from public.appointments where id = p_appointment; if not found then raise exception 'unknown appointment'; end if;
  select room_name into existing from public.video_rooms where appointment_id = p_appointment;
  if existing is not null then return existing; end if;
  insert into public.video_rooms(appointment_id, provider, room_name, access_opens_at, access_closes_at)
  values (p_appointment, p_provider, p_room,
          a.starts_at - make_interval(mins => public.setting_num('video.access_opens_minutes_before', 10)::int),
          a.ends_at + make_interval(mins => public.setting_num('video.access_closes_minutes_after', 15)::int))
  on conflict (appointment_id) do nothing;
  return (select room_name from public.video_rooms where appointment_id = p_appointment);
end $$;

-- ---------- messaging ----------
create or replace function public.get_or_create_conversation(p_other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); nid uuid; cid uuid; cust uuid;
begin
  if me is null then raise exception 'Not authorised' using errcode = '42501'; end if;
  if exists (select 1 from public.customers where user_id = me) then cust := me; select id into nid from public.nutritionists where user_id = p_other;
  elsif public.my_nutritionist_id() is not null then nid := public.my_nutritionist_id(); cust := p_other;
  else raise exception 'Not authorised' using errcode = '42501'; end if;
  if nid is null or cust is null or not exists (select 1 from public.customer_assignments a where a.customer_id = cust and a.nutritionist_id = nid and a.active) then
    raise exception 'not_assigned' using errcode = '42501'; end if;
  insert into public.conversations(customer_id, nutritionist_id) values (cust, nid) on conflict (customer_id, nutritionist_id) do nothing;
  select id into cid from public.conversations where customer_id = cust and nutritionist_id = nid;
  return cid;
end $$;

create or replace function public.on_message_inserted() returns trigger language plpgsql security definer set search_path = public as $$
declare c record; recipient uuid; sender_name text; recent int;
begin
  select count(*) into recent from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 minute';
  if recent > 30 then raise exception 'rate_limited'; end if;
  select * into c from public.conversations where id = new.conversation_id;
  recipient := case when new.sender_id = c.customer_id then (select user_id from public.nutritionists where id = c.nutritionist_id) else c.customer_id end;
  update public.conversations set last_message_at = new.created_at where id = c.id;
  select full_name into sender_name from public.user_profiles where id = new.sender_id;
  -- one unread alert per conversation (no notification storm while the thread is unread)
  if recipient is not null and not exists (select 1 from public.notifications n where n.user_id = recipient and n.kind = 'new_message' and n.read_at is null and n.dedupe_key = 'msg:' || c.id) then
    insert into public.notifications(user_id, kind, title, body, link, dedupe_key)
    values (recipient, 'new_message', 'New message from ' || coalesce(sender_name, 'your contact'), left(new.body, 120),
            case when recipient = c.customer_id then '/account/messages/' else '/nutritionist/messages/' end || c.id, 'msg:' || c.id);
  end if;
  return new;
end $$;
-- the dedupe index is unique per (user, dedupe_key); free the key when the notification is read so the next unread message can alert again
create or replace function public.free_dedupe_on_read() returns trigger language plpgsql as $$
begin if new.read_at is not null and old.read_at is null then new.dedupe_key := null; end if; return new; end $$;
create trigger trg_free_dedupe before update of read_at on public.notifications for each row execute function public.free_dedupe_on_read();
create trigger trg_message_inserted before insert on public.messages for each row execute function public.on_message_inserted();

create or replace function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.uid_active(); c record;
begin
  select * into c from public.conversations where id = p_conversation;
  if me is null or not found or not (c.customer_id = me or c.nutritionist_id = public.my_nutritionist_id()) then raise exception 'Not authorised' using errcode = '42501'; end if;
  update public.messages set read_at = now() where conversation_id = p_conversation and sender_id <> me and read_at is null;
  update public.notifications set read_at = now() where user_id = me and kind = 'new_message' and read_at is null and link like '%' || p_conversation::text;
end $$;

create or replace function public.mark_all_notifications_read() returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = public.uid_active() and read_at is null $$;

-- realtime: deliver inserts to subscribed clients (RLS still filters what each user may receive)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  end if;
end $$;

revoke execute on function public.register_video_room(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_video_room(uuid, text, text) to service_role;
revoke execute on function public.video_room_access(uuid), public.get_or_create_conversation(uuid), public.mark_conversation_read(uuid), public.mark_all_notifications_read() from public, anon;
grant execute on function public.video_room_access(uuid), public.get_or_create_conversation(uuid), public.mark_conversation_read(uuid), public.mark_all_notifications_read() to authenticated, service_role;
