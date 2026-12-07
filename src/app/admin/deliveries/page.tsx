import { Badge, Button, Card, EmptyState, Field, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatMoney } from '@/lib/format';
import { addLocationAction, addRateAction, addZoneAction, removeLocationAction, toggleZoneAction } from '../commerce-actions';
export const metadata = { title: 'Delivery zones' };
export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requirePermission('deliveries.manage'); const sp = await searchParams; const supabase = await createClient();
  const [{ data: zones }, { data: locs }, { data: rates }] = await Promise.all([supabase.from('delivery_zones').select('id,name,description,active').order('name'), supabase.from('delivery_zone_locations').select('id,zone_id,location_name').order('location_name'), supabase.from('delivery_rates').select('zone_id,charge,active,effective_from').order('effective_from', { ascending: false })]);
  return (<><PageHeader title="Delivery zones & fees" description="Customers are charged the active rate of the zone their delivery area belongs to. Collection is always free." /><AdminBanner saved={sp.saved} error={sp.error} />
    <Card className="mb-6"><form action={addZoneAction} className="flex flex-wrap items-end gap-3"><Field label="New zone" htmlFor="name"><input id="name" name="name" className="input" placeholder="e.g. Kampala Central" required /></Field><Field label="Description" htmlFor="description"><input id="description" name="description" className="input" /></Field><Button type="submit">Add zone</Button></form></Card>
    {zones?.length ? <div className="grid gap-5 lg:grid-cols-2">{zones.map((z) => { const cur = rates?.find((r) => r.zone_id === z.id && r.active); return (
      <Card key={z.id}><div className="flex items-start justify-between"><div><h2 className="font-semibold">{z.name}</h2><p className="text-sm text-ink-muted">{z.description}</p></div><Badge tone={z.active ? 'green' : 'gray'}>{z.active ? 'Active' : 'Disabled'}</Badge></div>
        <p className="mt-3 text-sm">Current charge: <strong>{cur ? formatMoney(cur.charge) : 'not set'}</strong></p>
        <form action={addRateAction} className="mt-2 flex items-end gap-2"><input type="hidden" name="zone_id" value={z.id} /><Field label="New charge (UGX)" htmlFor={`c${z.id}`}><input id={`c${z.id}`} name="charge" type="number" min={0} step={500} className="input" required /></Field><Button size="sm" type="submit">Update</Button></form>
        <h3 className="mt-4 text-sm font-semibold">Locations served</h3><ul className="mt-1 flex flex-wrap gap-2">{locs?.filter((l) => l.zone_id === z.id).map((l) => <li key={l.id}><form action={removeLocationAction} className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1 text-sm ring-1 ring-line">{l.location_name}<input type="hidden" name="id" value={l.id} /><button aria-label={`Remove ${l.location_name}`} className="text-danger">✕</button></form></li>)}</ul>
        <form action={addLocationAction} className="mt-2 flex gap-2"><input type="hidden" name="zone_id" value={z.id} /><input name="location_name" placeholder="Add area / district" className="input" aria-label="Location name" required /><Button size="sm" variant="secondary" type="submit">Add</Button></form>
        <form action={toggleZoneAction} className="mt-4"><input type="hidden" name="id" value={z.id} /><input type="hidden" name="active" value={String(!z.active)} /><button className="text-sm font-semibold text-brand hover:underline">{z.active ? 'Disable zone' : 'Enable zone'}</button></form></Card>); })}</div>
      : <EmptyState title="No delivery zones yet">Create a zone, add the areas it covers and set its charge. Until then customers can only choose collection.</EmptyState>}</>);
}
