import { Alert, PageHeader } from '@/components/ui';
import { AssessmentForm } from '@/components/booking/AssessmentForm';
import { requireRole } from '@/lib/auth/session';
import { safeNext } from '@/lib/validation/auth';
export const metadata = { title: 'Nutrition assessment' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await requireRole(['customer'], '/account/assessment');
  const sp = await searchParams; const next = safeNext(sp.next) ?? undefined;
  return (<><PageHeader title="Nutrition assessment" description="This helps your nutritionist prepare. It is required before your first booking and can be updated at any time." />
    {next && <div className="mb-4"><Alert tone="info">Complete this once, then you will return to your booking.</Alert></div>}<AssessmentForm next={next} /></>);
}
