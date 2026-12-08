# Deploying Diet Aid on Render

Everything you need is in `render.yaml`. Secrets are entered in Render's dashboard and never committed.

## 0. Before you start
- The code lives on branch **`claude/youthful-einstein-h7xhf3`** of `MoshMoris67/DIET-AID` (the repo's default branch `main` is still empty). Choose that branch in step 1, or ask for a pull request into `main`.
- The database is already live on Supabase (project `mczjtvzqftijroxacpcz`) with all migrations applied.

## 1. Create the services (about 5 minutes)
1. Render dashboard → **New → Blueprint** → connect GitHub → pick `MoshMoris67/DIET-AID` and the branch above.
2. Render reads `render.yaml` and shows two services: **diet-aid** (web) and **diet-aid-maintenance** (cron, ~US$1/month, sends queued emails).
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

> Use a **paid** web plan. The free plan sleeps when idle, so a payment confirmation from Pesapal can arrive while the app is asleep.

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
- **Scheduler:** holds expiring, balances flagged due and reminders queued run inside the database every 5 minutes. The Render cron job only sends queued emails.
- **Backups:** Supabase Pro includes daily backups and point-in-time recovery; enable it before real customer data arrives.
- **Going live with Pesapal:** swap in your live key/secret, set `PESAPAL_ENV=live`, re-run step 4 with the live credentials, redeploy.
