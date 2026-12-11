# Operations runbook

## Backups and recovery
- **Database:** Supabase Pro includes daily backups and optional point-in-time recovery. The free plan has **no** automatic backups you can restore from — upgrade before real customer data arrives (Supabase → Project Settings → Add-ons → Point in Time Recovery).
- **Manual export (any plan):** from a machine with PostgreSQL client tools, using the connection string in Supabase → Project Settings → Database:
  ```bash
  pg_dump "postgresql://postgres:<DB_PASSWORD>@db.mczjtvzqftijroxacpcz.supabase.co:5432/postgres" --schema=public --format=custom -f diet-aid-$(date +%F).dump
  ```
  Store the file encrypted and off the laptop (it contains health data).
- **Files:** uploaded documents live in Supabase Storage buckets (`assessment-documents`, `reports`, `receipts`, photos). Back them up with the Supabase dashboard download or the Storage API; they are not part of `pg_dump`.
- **Restore test:** once per quarter restore a dump into a *separate* throwaway Supabase project and open the app against it. An untested backup is not a backup.
- **Rebuild from scratch:** apply `supabase/migrations/0001…` in order, then create the first Super Admin with `scripts/bootstrap-super-admin.mjs`.

## Secrets and key rotation
| Secret | Where | Rotate when |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env | staff leave, suspected leak (Supabase → API → reset JWT secret rotates all keys) |
| `PESAPAL_CONSUMER_KEY/SECRET` | Vercel env | Pesapal dashboard → regenerate; update Vercel; redeploy |
| `DAILY_API_KEY`, `RESEND_API_KEY` | Vercel env | provider dashboard → regenerate; update Vercel; redeploy |
| `CRON_SECRET` | Vercel env + scheduler | any time; update both |
| Supabase access token (used by developer tooling) | developer's secure store | revoke when work is finished |
After rotating, redeploy and run `node scripts/smoke.mjs https://<site>`.

## Incident checklist
1. **Contain:** deactivate affected accounts (Admin → User management) — sign-in is revoked immediately; rotate any exposed key.
2. **Investigate:** Admin → Audit logs shows who changed or opened what; sensitive record openings are listed as `sensitive_read`.
3. **Assess:** was personal or health data accessed? If so, Uganda's Data Protection and Privacy Act requires notifying the Personal Data Protection Office (and affected people) within the statutory window — take legal advice.
4. **Recover:** restore from backup if data was altered; replay missed payments from the Pesapal dashboard (the IPN handler is idempotent).
5. **Learn:** record what happened and add a test.

## Customer data requests
- **Access:** customer self-service at *My profile → Download my data*.
- **Deletion:** customer presses *Request account deletion* → admins with user-management permission are notified → confirm identity with the customer → Super Admin opens the customer record → *Erase this customer's personal data* (type ERASE). Open bookings/orders must be closed first. Payment and audit records are retained (legal), but no longer identify the person.
- **Correction:** customers edit contact details themselves; clinical corrections go through the nutritionist.

## Routine checks
- Weekly: Admin → Refunds (requests waiting), Orders (stuck pending), Reports approvals.
- Monthly: `npm audit`; review roles/permissions; confirm backups; review audit log for unusual access.
- After any deploy: `node scripts/smoke.mjs https://<site>`.
