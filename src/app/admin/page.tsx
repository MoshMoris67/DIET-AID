import { Alert, Card, PageHeader, Stat } from '@/components/ui';
import { Bars, HBars } from '@/components/portal/Bars';
import { createClient } from '@/lib/supabase/server';
import { requireRole, ADMIN_ROLES } from '@/lib/auth/session';
import { formatMoney } from '@/lib/format';
export const metadata = { title: 'Admin dashboard' };

const COUNTS: [string, string][] = [['customers', 'Total customers'], ['active_nutritionists', 'Active nutritionists'], ['appointments_today', "Today's appointments"], ['appointments_upcoming', 'Upcoming appointments'], ['completed_consultations', 'Completed consultations'], ['reports_pending', 'Pending report approvals'], ['orders_total', 'Total orders'], ['low_stock', 'Low-stock products']];
const MONEY: [string, string][] = [['consultation_revenue_month', 'Consultation revenue (this month)'], ['product_revenue_month', 'Product revenue (this month)'], ['outstanding_balances', 'Outstanding consultation balances']];
type S = { revenue_by_day?: { day: string; consultation: number; product: number; delivery: number }[]; appointments_by_day?: { day: string; count: number }[]; category_performance?: { name: string; revenue: number; appointments: number }[]; top_products?: { name: string; units: number; revenue: number }[]; customer_growth?: { month: string; new: number }[]; nutritionist_performance?: { name: string; completed: number; booked: number }[] };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; days?: string }> }) {
  await requireRole(ADMIN_ROLES, '/admin'); const sp = await searchParams; const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const supabase = await createClient();
  const [{ data, error }, { data: series }] = await Promise.all([supabase.rpc('admin_overview'), supabase.rpc('dashboard_series', { p_days: days })]);
  const m = (data ?? {}) as Record<string, number>; const s = (series ?? {}) as S;
  return (<>
    <PageHeader title="Dashboard" description="Live figures from the database, limited to what your permissions allow." actions={<div className="flex gap-2 text-sm">{[7, 30, 90].map((d) => <a key={d} href={`/admin?days=${d}`} className={`rounded-full border px-3 py-1 font-medium ${d === days ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{d} days</a>)}</div>} />
    {sp.error === 'forbidden' && <div className="mb-4"><Alert tone="error">You do not have permission to open that section.</Alert></div>}{error && <Alert tone="error">Could not load metrics.</Alert>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{MONEY.filter(([k]) => k in m).map(([k, l]) => <Stat key={k} label={l} value={formatMoney(m[k])} />)}{COUNTS.filter(([k]) => k in m).map(([k, l]) => <Stat key={k} label={l} value={m[k]} />)}</div>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      {s.revenue_by_day && <Card className="lg:col-span-2"><h2 className="mb-3 font-semibold">Revenue over time</h2><Bars title="Revenue over time" format={(n) => formatMoney(n)} series={[{ name: 'Consultations', color: '#176B45' }, { name: 'Products', color: '#C9A44C' }, { name: 'Delivery', color: '#65A982' }]} data={s.revenue_by_day.map((d) => ({ label: d.day.slice(5), values: [Number(d.consultation), Number(d.product), Number(d.delivery)] }))} /></Card>}
      {s.appointments_by_day && <Card><h2 className="mb-3 font-semibold">Appointment trend (incl. next 14 days)</h2><Bars title="Appointments per day" series={[{ name: 'Appointments', color: '#176B45' }]} data={s.appointments_by_day.map((d) => ({ label: d.day.slice(5), values: [Number(d.count)] }))} /></Card>}
      {s.category_performance && <Card><h2 className="mb-3 font-semibold">Consultation revenue by category</h2><HBars format={(n) => formatMoney(n)} rows={s.category_performance.map((c) => ({ label: `${c.name} (${c.appointments})`, value: Number(c.revenue) }))} /></Card>}
      {s.top_products && <Card><h2 className="mb-3 font-semibold">Product sales</h2><HBars format={(n) => formatMoney(n)} rows={s.top_products.map((p) => ({ label: `${p.name} (${p.units})`, value: Number(p.revenue) }))} /></Card>}
      {s.customer_growth && <Card><h2 className="mb-3 font-semibold">New customers per month</h2><Bars title="New customers per month" series={[{ name: 'New customers', color: '#65A982' }]} data={s.customer_growth.map((c) => ({ label: c.month.slice(0, 7), values: [Number(c.new)] }))} /></Card>}
      {s.nutritionist_performance && <Card className="lg:col-span-2"><h2 className="mb-3 font-semibold">Nutritionist performance</h2><HBars rows={s.nutritionist_performance.map((n) => ({ label: `${n.name} — ${n.completed} completed / ${n.booked} booked`, value: Number(n.booked) }))} /></Card>}
    </div></>);
}
