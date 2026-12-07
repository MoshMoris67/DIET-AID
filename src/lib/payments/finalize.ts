import 'server-only';
import { createServiceClient } from '@/lib/supabase/admin';
import { getTransactionStatus } from '@/lib/payments/pesapal';
import { sendPendingEmails } from '@/lib/email';

export type FinalizeResult = { result: string; paymentId?: string; appointmentId?: string | null; orderId?: string | null; state?: string };

/**
 * The ONLY path by which a payment can become successful.
 * Never trusts the browser redirect or the IPN body: the status is fetched server-to-server from Pesapal,
 * the merchant reference, amount and currency are checked, then the database applies it idempotently.
 */
export async function finalizePesapalPayment(orderTrackingId: string, merchantReference: string): Promise<FinalizeResult> {
  const svc = createServiceClient();
  const { data: pay } = await svc.from('payments').select('id,reference,amount,currency,provider_reference').eq('reference', merchantReference).maybeSingle();
  if (!pay) return { result: 'unknown_payment' };
  if (pay.provider_reference && pay.provider_reference !== orderTrackingId) return { result: 'tracking_id_mismatch', paymentId: pay.id };
  const status = await getTransactionStatus(orderTrackingId);
  if (status.merchantReference !== pay.reference) return { result: 'reference_mismatch', paymentId: pay.id };
  const amount = status.currency === pay.currency ? Math.round(status.amount) : -1;   // currency mismatch can never match the expected amount
  const { data: result, error } = await svc.rpc('apply_payment_result', {
    p_payment: pay.id, p_event_id: `${orderTrackingId}:${status.state}`, p_state: status.state, p_amount: amount,
    p_method: status.method ?? '', p_provider_ref: orderTrackingId, p_payload: status.raw as never,
  });
  if (error) throw new Error(`apply_payment_result failed: ${error.message}`);
  const { data: alloc } = await svc.from('payment_allocations').select('appointment_id').eq('payment_id', pay.id).not('appointment_id', 'is', null).limit(1).maybeSingle();
  const { data: oal } = await svc.from('payment_allocations').select('order_id').eq('payment_id', pay.id).not('order_id', 'is', null).limit(1).maybeSingle();
  void sendPendingEmails().catch(() => {});      // best effort; the cron sweep retries
  return { result: String(result), paymentId: pay.id, appointmentId: alloc?.appointment_id ?? null, orderId: oal?.order_id ?? null, state: status.state };
}
