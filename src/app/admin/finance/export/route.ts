import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const cell = (v: unknown) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };   // neutralise spreadsheet formula injection
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams; const re = /^\d{4}-\d{2}-\d{2}$/; const from = q.get('from') ?? ''; const to = q.get('to') ?? '';
  if (!re.test(from) || !re.test(to)) return NextResponse.json({ error: 'Invalid dates' }, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('finance_ledger', { p_from: from, p_to: to, p_method: q.get('method') || undefined });   // the database enforces finance.view
  if (error) return NextResponse.json({ error: 'Not authorised' }, { status: 403 });
  await supabase.rpc('log_sensitive_access', { p_entity: 'finance_export', p_entity_id: `${from}..${to}` });
  const head = ['paid_at', 'payment_reference', 'method', 'category', 'amount', 'currency', 'customer', 'related_booking_or_order'];
  const lines = [head.join(','), ...(data ?? []).map((r: Record<string, unknown>) => [r.paid_at, r.payment_ref, r.method, r.kind, r.amount, r.currency, r.customer_name, r.related].map(cell).join(','))];
  return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="diet-aid-finance-${from}-to-${to}.csv"`, 'Cache-Control': 'private, no-store' } });
}
