/** Money is stored as integer minor units. UGX has exponent 0. Add currencies by extending EXPONENTS (or loading from `currencies`). */
const EXPONENTS: Record<string, number> = { UGX: 0 };
export function formatMoney(minor: number | bigint | null | undefined, currency = 'UGX'): string {
  if (minor === null || minor === undefined) return '—';
  const exp = EXPONENTS[currency] ?? 2;
  const value = Number(minor) / 10 ** exp;
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency, minimumFractionDigits: exp, maximumFractionDigits: exp }).format(value).replace(/ /g, ' ');
}
export const TZ = 'Africa/Kampala';
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(iso));
}
export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/nutritionist-photos/${path}` : null;
}
