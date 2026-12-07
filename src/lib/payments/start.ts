import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { getSessionUser } from '@/lib/auth/session';
import { isServiceRoleConfigured, siteUrl } from '@/lib/env';
import { isPesapalConfigured, submitOrder } from '@/lib/payments/pesapal';

export const paymentsReady = () => isPesapalConfigured() && isServiceRoleConfigured && Boolean(process.env.PESAPAL_IPN_ID);

/** Hands an already-created payment row to Pesapal and returns the hosted-checkout URL. Marks the payment failed if the provider can't be reached. */
export async function startPesapalForPayment(p: { paymentId: string; reference: string; amount: number; currency: string; description: string }): Promise<{ redirectUrl?: string; error?: string }> {
  const user = await getSessionUser(); if (!user) return { error: 'Please sign in again.' };
  const supabase = await createClient(); const svc = createServiceClient();
  try {
    const { data: prof } = await supabase.from('user_profiles').select('phone').eq('id', user.id).maybeSingle();
    const order = await submitOrder({ reference: p.reference, amount: p.amount, currency: p.currency, description: p.description, callbackUrl: `${siteUrl}/payments/pesapal/callback`, customer: { email: user.email, phone: prof?.phone, name: user.fullName } });
    await svc.from('payments').update({ provider_reference: order.orderTrackingId }).eq('id', p.paymentId);
    return { redirectUrl: order.redirectUrl };
  } catch {
    await svc.from('payments').update({ status: 'failed' }).eq('id', p.paymentId).eq('status', 'pending');
    return { error: 'We could not reach the payment provider. Nothing was charged. Please try again.' };
  }
}
