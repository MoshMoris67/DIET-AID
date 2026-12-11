# Diet Aid Nutrition Consultants — platform

Next.js 15 (App Router) + Tailwind + Supabase (Postgres, Auth, RLS, Storage). One backend serves the Customer, Nutritionist and Admin portals.

## Status — Stage 1 (Foundation) complete
- Schema for **all** modules (`supabase/migrations/0001–0007`): identity, roles/permissions, categories, nutritionists, availability, appointments (DB-level overlap exclusion), payments + allocations + idempotent events, refunds, assessments, reports (versioned approval workflow), meal plans, progress, messaging, products, inventory (append-only, idempotent sale deduction), delivery, orders, audit logs.
- Row-level security on every table, least-privilege grants, private storage buckets.
- Auth: registration with mandatory consent, login, logout, password reset, route protection, role-based portals.
- Admin: dashboard (real metrics), create/activate/deactivate nutritionists, change category (history kept), pricing, customers list, audit log.
- Public site: home, about, services, nutritionists (filter by category/specialisation), shop listing, contact, privacy. PWA manifest, service worker, offline page.
- **Not yet built (later stages):** booking engine & payments, assessments/reports/meal plans UI, cart/checkout/inventory UI, messaging, video, financial reports.

## Status — all six stages built
Foundation · booking & payments · consultations · shop & finance · messaging & video · hardening. See `SECURITY.md` (controls, tests, accepted risks), `docs/RUNBOOK.md` (backups, key rotation, incidents, data requests) and `DEPLOYMENT.md` (Vercel/Render).
Known external dependencies: Pesapal live credentials, Daily (video), Resend/SMTP (email) — each degrades to a clear "not configured" state until connected.

## Run
```bash
cp .env.example .env.local      # fill Supabase values
npm install
npm run dev
```
1. Create a Supabase project; apply `supabase/migrations/*.sql` in order (SQL editor or `supabase db push`).
2. Create the first Super Admin: `node scripts/bootstrap-super-admin.mjs <email> "<name>" "<password>"`.
3. In Supabase Auth settings: enable email confirmation and set the Site URL / redirect URL to `NEXT_PUBLIC_SITE_URL` + `/auth/callback`; configure SMTP so invitations and resets are delivered.

## Tests
`npm run db:test` — spins up a throwaway Postgres with Supabase stubs, applies migrations and runs RLS/integrity tests (privilege isolation, overlap prevention, payment/stock idempotency, report workflow, audit).

## Rules
All business values (fees, deposit %, windows, durations) live in the database. Secrets are server-side only. Sample data must only ever be added to a clearly labelled dev environment.
