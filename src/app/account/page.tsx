import { ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'My account' };
export default async function Account() {
  const user = await requireRole(['customer'], '/account');
  return (<>
    <PageHeader title={`Hello, ${user.fullName.split(' ')[0]}`} description="Your wellness journey starts here." />
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><h2 className="font-semibold">Next appointment</h2><div className="mt-4"><EmptyState title="No appointments yet" action={<ButtonLink href="/nutritionists">Find a nutritionist</ButtonLink>}>Booking, payments, assessments, reports and meal plans are added in the next development stages.</EmptyState></div></Card>
      <Card><h2 className="font-semibold">Your profile</h2><p className="mt-2 text-sm text-ink-muted">Keep your contact details up to date so your nutritionist can reach you.</p><ButtonLink href="/account/profile" variant="secondary" className="mt-4">Edit profile</ButtonLink></Card>
    </div></>);
}
