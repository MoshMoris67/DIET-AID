import { NextResponse, type NextRequest } from 'next/server';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime, formatMoney } from '@/lib/format';

const METHOD: Record<string, string> = { mtn_mobile_money: 'MTN Mobile Money', airtel_money: 'Airtel Money', bank: 'Bank', merchant_code: 'Merchant code', card: 'Card' };
const KIND: Record<string, string> = { consultation_deposit: 'Consultation deposit', consultation_balance: 'Consultation balance', product: 'Products', delivery: 'Delivery fee' };

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from('payments').select('id,reference,status,method,amount,currency,paid_at,customer_id,receipts(receipt_no,issued_at),payment_allocations(kind,amount,appointment_id,order_id)').eq('id', id).maybeSingle();   // RLS: owner or authorised admin
  if (!p || !['successful', 'partially_refunded', 'refunded'].includes(p.status)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { data: cust } = await supabase.from('user_profiles').select('full_name,email,phone').eq('id', p.customer_id).maybeSingle();
  const allocs = p.payment_allocations as { kind: string; amount: number; appointment_id: string | null }[];
  const apptIds = allocs.map((a) => a.appointment_id).filter(Boolean) as string[];
  const { data: appts } = apptIds.length ? await supabase.from('appointments').select('id,reference,starts_at').in('id', apptIds) : { data: [] };
  const receipt = (p.receipts as unknown as { receipt_no: string; issued_at: string }[] | { receipt_no: string; issued_at: string } | null);
  const r = Array.isArray(receipt) ? receipt[0] : receipt;

  const pdf = await PDFDocument.create(); const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold); const font = await pdf.embedFont(StandardFonts.Helvetica);
  const green = rgb(0.09, 0.42, 0.27); const ink = rgb(0.15, 0.2, 0.18);
  page.drawRectangle({ x: 0, y: 772, width: 595, height: 70, color: green });
  page.drawText('Diet Aid Nutrition Consultants', { x: 40, y: 810, size: 18, font: bold, color: rgb(1, 1, 1) });
  page.drawText('PAYMENT RECEIPT', { x: 40, y: 788, size: 10, font, color: rgb(0.9, 0.95, 0.92) });
  let y = 730;
  const row = (k: string, v: string) => { page.drawText(k, { x: 40, y, size: 10, font, color: rgb(0.4, 0.45, 0.43) }); page.drawText(v, { x: 200, y, size: 11, font: bold, color: ink }); y -= 22; };
  row('Receipt no.', r?.receipt_no ?? '—'); row('Payment reference', p.reference); row('Payment date', formatDateTime(p.paid_at));
  row('Payment method', p.method ? METHOD[p.method] ?? p.method : '—'); y -= 8;
  row('Customer', cust?.full_name ?? '—'); row('Email', cust?.email ?? '—'); if (cust?.phone) row('Phone', cust.phone); y -= 8;
  page.drawText('Description', { x: 40, y, size: 10, font: bold, color: green }); page.drawText('Amount', { x: 470, y, size: 10, font: bold, color: green }); y -= 8;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 0.8, color: green }); y -= 20;
  for (const a of allocs) {
    const ap = appts?.find((x) => x.id === a.appointment_id);
    page.drawText(`${KIND[a.kind] ?? a.kind}${ap ? ` — booking ${ap.reference} (${formatDateTime(ap.starts_at)})` : ''}`, { x: 40, y, size: 10, font, color: ink, maxWidth: 410 });
    page.drawText(formatMoney(a.amount, p.currency), { x: 470, y, size: 10, font, color: ink }); y -= 20;
  }
  page.drawLine({ start: { x: 40, y: y + 8 }, end: { x: 555, y: y + 8 }, thickness: 0.8, color: green }); y -= 14;
  page.drawText('Total paid', { x: 40, y, size: 12, font: bold, color: ink }); page.drawText(formatMoney(p.amount, p.currency), { x: 470, y, size: 12, font: bold, color: ink });
  page.drawText('Thank you. This receipt was generated from verified payment records.', { x: 40, y: 60, size: 9, font, color: rgb(0.45, 0.5, 0.48) });
  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="receipt-${p.reference}.pdf"`, 'Cache-Control': 'private, no-store' } });
}
