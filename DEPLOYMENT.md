# Deploying Diet Aid

Two ready-made options. **Vercel** is simplest for testing (free, no card, never sleeps); **Render** is also supported (`render.yaml`, free plan sleeps when idle).

## Option A — Vercel (recommended for testing)
1. vercel.com → sign up with GitHub (no card for the Hobby plan) → **Add New → Project** → import `MoshMoris67/DIET-AID`.
2. Set **Production Branch** to `claude/youthful-einstein-h7xhf3` (the repo's `main` is still empty) — *Settings → Git*.
3. Before the first deploy, add these under **Environment Variables** (same names as the table below):
   `NEXT_PUBLIC_SUPABASE_URL=https://mczjtvzqftijroxacpcz.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_HNrnjSfeEWPIF1Z11UvIIQ_HT-5UnIT`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `PESAPAL_ENV=sandbox`, plus the Pesapal / Daily / Resend values when you have them, and `CRON_SECRET` (any long random string).
4. Deploy. Copy the address (e.g. `https://diet-aid.vercel.app`), set `NEXT_PUBLIC_SITE_URL` to it, and **Redeploy** (public variables are fixed at build time).
5. Continue with steps 3–7 below (Supabase sign-in URLs, Pesapal callback, smoke test, first admin, sandbox booking).
- The Hobby plan's terms limit it to personal/non-commercial use: fine for testing; use Pro for the live business. Hobby cron jobs run at most daily, so use cron-job.org (free) to call `/api/cron/maintenance` every 5 minutes if you want reminder emails.

## Option B — Render

Everything you need is in `render.yaml`. Secrets are entered in Render's dashboard and never committed.

## 0. Before you start
- The code lives on branch **`claude/youthful-einstein-h7xhf3`** of `MoshMoris67/DIET-AID` (the repo's default branch `main` is still empty). Choose that branch in step 1, or ask for a pull request into `main`.
- The database is already live on Supabase (project `mczjtvzqftijroxacpcz`) with all migrations applied.

## 1. Create the services (about 5 minutes)
1. Render dashboard → **New → Blueprint** → connect GitHub → pick `MoshMoris67/DIET-AID` and the branch above.
2. Render reads `render.yaml` and shows one service: **diet-aid** (web, **free plan** so no card is needed for testing). A paid scheduler job is included but commented out — see *Operating notes*.
3. It asks for the secret values. Fill what you have now; the rest can be added later under *Environment*:

| Variable | Where to get it | Needed for |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → **service_role** | creating nutritionists/admins, payments, receipts (**required**) |
| `NEXT_PUBLIC_SITE_URL` | your Render URL, e.g. `https://diet-aid.onrender.com` (set after the first deploy) | links in emails, Pesapal return address (**required**) |
| `PESAPAL_CONSUMER_KEY`, `PESAPAL_CONSUMER_SECRET` | Pesapal merchant dashboard (use the **sandbox** pair first) | payments |
| `PESAPAL_IPN_ID` | printed by step 4 | payments |
| `DAILY_API_KEY`, `DAILY_DOMAIN` | Daily dashboard (domain = the part before `.daily.co`) | video calls |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend dashboard; sender must be on a domain you verified | email |

`CRON_SECRET` is generated for you. `PESAPAL_ENV` stays `sandbox` until you go live.

> The Blueprint uses Render's **free** plan so you can test without a card. A free service sleeps after ~15 minutes idle, so the first page load takes ~30 seconds and a payment confirmation from Pesapal can arrive while it is asleep (the customer's return visit still re-verifies the payment, so nothing is lost — but it can look slow). Before real customers, change `plan: free` to `plan: starter` in `render.yaml`.

## 2. Tell the app its own address
After the first deploy, copy the URL Render gives you into `NEXT_PUBLIC_SITE_URL` and click **Manual Deploy → Deploy latest commit** (public variables are baked in at build time).

## 3. Point Supabase sign-in at the site
Supabase → Authentication → URL Configuration:
- **Site URL:** your Render URL
- **Redirect URLs:** `https://<your-render-url>/auth/callback`

(Or give the URL to your developer assistant, which can set it through the Supabase API.) For real email delivery of sign-up and password-reset mails, also set up **Authentication → SMTP** (Resend works).

## 4. Register the Pesapal callback (once)
On your own computer, with Node 20+:
```bash
PESAPAL_ENV=sandbox PESAPAL_CONSUMER_KEY=... PESAPAL_CONSUMER_SECRET=... \
  node scripts/register-pesapal-ipn.mjs https://<your-render-url>
```
Copy the printed `PESAPAL_IPN_ID=...` into Render's environment and redeploy.

## 5. Check it
```bash
node scripts/smoke.mjs https://<your-render-url>
```
It confirms pages load, sign-in is enforced, security headers are present, and lists which integrations are still unconfigured. Also open **Admin → Settings**, which shows the same status.

## 6. First login
Create the first Super Admin once, from your computer:
```bash
SUPABASE_URL=https://mczjtvzqftijroxacpcz.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
  node scripts/bootstrap-super-admin.mjs you@example.com "Your Name" "a-long-password"
```

## 7. One sandbox booking
Register a customer, complete an assessment, book a consultation and pay the deposit with Pesapal's sandbox test credentials. The booking should become **Confirmed** only after Pesapal's server-side confirmation arrives.

## Operating notes
- **Scheduler:** holds expiring, balances flagged due and reminders queued run inside the database every 5 minutes. Only **sending queued emails** needs an outside caller: uncomment the cron block in `render.yaml` (about US$1/month), or call `GET /api/cron/maintenance` every 5 minutes from any free scheduler (for example cron-job.org) with the header `Authorization: Bearer <CRON_SECRET>`. Without it, emails are still sent right after each payment, but reminder emails are not.
- **Backups:** Supabase Pro includes daily backups and point-in-time recovery; enable it before real customer data arrives.
- **Going live with Pesapal:** swap in your live key/secret, set `PESAPAL_ENV=live`, re-run step 4 with the live credentials, redeploy.
