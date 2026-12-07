/** East Africa Time is UTC+3 with no DST, so day arithmetic on fixed offsets is exact. */
export const DAY_MS = 86400000;
export const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00+03:00`);
export const ymdOf = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala' }).format(d);
export const addDays = (ymd: string, n: number) => ymdOf(new Date(dayStart(ymd).getTime() + n * DAY_MS + 12 * 3600000));
export const weekdayOf = (ymd: string) => new Date(`${ymd}T12:00:00+03:00`).getUTCDay();          // 0 = Sunday
export const mondayOf = (ymd: string) => addDays(ymd, -((weekdayOf(ymd) + 6) % 7));
export const monthGrid = (ymd: string): string[] => { const first = `${ymd.slice(0, 7)}-01`; const start = mondayOf(first); return Array.from({ length: 42 }, (_, i) => addDays(start, i)); };
export const labelDay = (ymd: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Kampala' }).format(dayStart(ymd));
export const labelMonth = (ymd: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Kampala' }).format(dayStart(ymd));
export const hhmm = (iso: string) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Kampala' }).format(new Date(iso));
export const safeYmd = (s: string | undefined, fallback: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(+dayStart(s)) ? s : fallback);
