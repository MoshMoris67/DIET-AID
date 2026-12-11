import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Right of access: everything the system holds about the signed-in customer, as a JSON download. */
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('export_my_data');
  if (error || !data) return NextResponse.json({ error: 'Sign in as a customer to export your data.' }, { status: 401 });
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="diet-aid-my-data-${day}.json"`, 'Cache-Control': 'private, no-store' } });
}
