import { Alert, Card, PageHeader, Stat } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole, ADMIN_ROLES } from '@/lib/auth/session';
export const metadata = { title: 'Admin dashboard' };

const LABELS: [string, string][] = [['customers', 'Total customers'], ['active_nutritionists', 'Active nutritionists'], ['appointments_today', "Today's appointments"], ['appointments_upcoming', 'Upcoming appointments'], ['reports_pending', 'Pending report approvals'], ['low_stock', 'Low-stock products']];
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireRole(ADMIN_ROLES, '/admin');
  const sp = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_overview');
  const m = (data ?? {}) as Record<string, number>;
  return (<>
    <PageHeader title="Dashboard" description="Live figures from the database, limited to what your permissions allow." />
    {sp.error === 'forbidden' && <div className="mb-4"><Alert tone="error">You do not have permission to open that section.</Alert></div>}
    {error && <Alert tone="error">Could not load metrics.</Alert>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {LABELS.filter(([k]) => k in m).map(([k, l]) => <Stat key={k} label={l} value={m[k]} />)}
    </div>
    <Card className="mt-6"><h2 className="font-semibold">Coming in later stages</h2><p className="mt-1 text-sm text-ink-muted">Revenue, payments, orders, inventory and financial charts appear here as those modules are built. Nothing on this page is sample data.</p></Card>
  </>);
}
