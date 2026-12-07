import { Alert, Button, Card, Field, PageHeader } from '@/components/ui';
import { requirePermission } from '@/lib/auth/session';
import { broadcastAction } from '../people-actions';
export const metadata = { title: 'Announcements' };
export default async function Page({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  await requirePermission('notifications.send'); const sp = await searchParams;
  return (<><PageHeader title="Announcements" description="Send an in-app notification (and email, when email is configured) to a group. Each send is recorded in the audit log." />
    {sp.sent && <div className="mb-4"><Alert tone="success">Sent to {sp.sent} recipient(s).</Alert></div>}{sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    <Card><form action={broadcastAction} className="max-w-xl space-y-4"><Field label="Audience" htmlFor="audience"><select id="audience" name="audience" className="input" defaultValue="customers"><option value="customers">All active customers</option><option value="nutritionists">All active nutritionists</option><option value="everyone">Everyone</option></select></Field>
      <Field label="Title" htmlFor="title"><input id="title" name="title" maxLength={120} className="input" required /></Field><Field label="Message" htmlFor="body"><textarea id="body" name="body" rows={4} maxLength={1000} className="input" /></Field>
      <Field label="Link (optional)" htmlFor="link" hint="A page inside the site, e.g. /shop"><input id="link" name="link" className="input" placeholder="/shop" /></Field><Button type="submit">Send announcement</Button></form></Card></>);
}
