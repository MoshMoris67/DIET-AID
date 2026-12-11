# Security overview

How Diet Aid protects customer and business data, what has been verified, and what is accepted risk.

## Controls in place
| Area | Control | Verified by |
|---|---|---|
| Access control | Row-level security on **every** table; roles and permissions enforced in the database, not just hidden menus. Nutritionist categories never grant permissions. | `tests/db/01,02,07,08` and live browser tests |
| Privileged functions | All `SECURITY DEFINER` functions pin `search_path`; helper/trigger functions are not callable from the browser; audit entries can only be written by the database or the server | `tests/db/10_hardening.sql`, live audit queries |
| Health records | Customers see only their own; nutritionists only assigned customers; admins only with a separate sensitive-records permission; every opening is audit-logged; private notes are never visible to customers | `tests/db/04`, live tests |
| Payments | A booking/order is confirmed only after the server verifies the payment with Pesapal; callbacks are idempotent; amounts and currency are re-checked; late/duplicate payments become refund requests | `tests/db/03,05,09` |
| Audit trail | Append-only log of user, role, category, appointment, payment, refund, report, inventory, record-access, export and erasure events | `tests/db/01,10` |
| Abuse limits | Database-backed rate limits on login, registration and password reset; max 3 unpaid slot holds per customer; message flood limit | `tests/db/06,10` |
| Uploads | Size and type limits enforced by storage itself; private buckets for health documents, reports and receipts | live audit |
| Video | Private rooms, unguessable names, per-user tokens expiring with the appointment window, recording never enabled, access decided in the database | `tests/db/06` + mock-provider live tests |
| Sessions & links | HTTP-only auth cookies, server-side token validation on every request; email links complete only after a button press so mail scanners cannot consume them | live tests |
| Transport & headers | HSTS, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, strict referrer policy, camera/microphone limited to the video page | `scripts/smoke.mjs` |
| Secrets | Service-role, payment, video and email keys are server-only environment variables; none are in the repository | code review (`server-only` imports) |
| Data rights | Customers can download their data and request deletion; Super Admin can erase personal data while financial/audit records are retained | `tests/db/10_hardening.sql` |
| Frontend safety | React escapes all output; no `dangerouslySetInnerHTML`; redirect targets validated; CSV export neutralises formula injection | code review |

## Accepted risks / known limitations
- **Dependency advisories (npm audit):** (1) *PostCSS inside Next.js* — only processes this project's own stylesheet at build time, never untrusted CSS; the fix requires a major Next upgrade. (2) *Zod* memory exhaustion on huge constrained collections — all request bodies are capped (6 MB) and the schemas validate small, bounded arrays; the fix is a major Zod upgrade. Both should be revisited at the next planned framework upgrade.
- **Built-in Supabase email** is rate limited and cannot be customised on the free plan; connect your own SMTP provider before real customers, then switch email confirmation back **on**.
- **Rate limiting fails open** if the limiter database call errors, so an outage can never lock customers out. Supabase Auth's own limits still apply.
- **CSP** currently restricts framing, base URI and plugins only. A full script-source policy was not enabled because it could not be tested against the live video and payment providers.
- **Mobile-money and card data** never touch this system; payment pages are hosted by Pesapal.
- **Legal:** the privacy notice is a draft and needs review against Uganda's Data Protection and Privacy Act, 2019 (including registration with the Personal Data Protection Office, retention periods, and cross-border transfer wording for international customers).

## Reporting a vulnerability
Email the business owner. Do not include real customer data in the report.
