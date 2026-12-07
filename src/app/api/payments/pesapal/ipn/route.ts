import { NextResponse, type NextRequest } from 'next/server';
import { finalizePesapalPayment } from '@/lib/payments/finalize';

/** Pesapal Instant Payment Notification (GET). Handles delayed/retried callbacks; processing is idempotent in the database. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const tracking = q.get('OrderTrackingId') ?? ''; const ref = q.get('OrderMerchantReference') ?? ''; const type = q.get('OrderNotificationType') ?? 'IPNCHANGE';
  let status = 200;
  try { if (tracking && ref) await finalizePesapalPayment(tracking, ref); else status = 500; } catch { status = 500; }   // 500 makes Pesapal retry
  return NextResponse.json({ orderNotificationType: type, orderTrackingId: tracking, orderMerchantReference: ref, status });
}
