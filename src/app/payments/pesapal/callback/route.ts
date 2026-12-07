import { NextResponse, type NextRequest } from 'next/server';
import { finalizePesapalPayment } from '@/lib/payments/finalize';
import { isServiceRoleConfigured } from '@/lib/env';

/** Browser return URL. The redirect itself proves nothing: we re-verify with Pesapal before showing any outcome. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams; const origin = request.nextUrl.origin;
  const tracking = q.get('OrderTrackingId'); const ref = q.get('OrderMerchantReference');
  if (!tracking || !ref || !isServiceRoleConfigured) return NextResponse.redirect(`${origin}/account/payments?status=unknown`);
  try {
    const r = await finalizePesapalPayment(tracking, ref);
    const target = r.appointmentId ? `/account/appointments/${r.appointmentId}` : r.orderId ? `/account/orders/${r.orderId}` : '/account/payments';
    const flag = r.state === 'successful' && ['applied', 'already_processed', 'duplicate'].includes(r.result) ? 'paid' : r.state === 'failed' ? 'failed' : r.state === 'pending' ? 'pending' : 'review';
    return NextResponse.redirect(`${origin}${target}?payment=${flag}`);
  } catch {
    return NextResponse.redirect(`${origin}/account/payments?payment=pending`);   // verification can be retried by the IPN
  }
}
