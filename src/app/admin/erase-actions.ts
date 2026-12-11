'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/env';

/** Right of erasure. The database function does the permission check and the scrub; this adds the parts only the server can do (files and sign-in). */
export async function eraseCustomerAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('user_id')); const back = `/admin/customers/${id}`;
  if (String(fd.get('confirm') ?? '').trim() !== 'ERASE') redirect(`${back}?error=${encodeURIComponent('Type ERASE to confirm.')}`);
  if (!isServiceRoleConfigured) redirect(`${back}?error=${encodeURIComponent('The server key is not configured, so files and sign-in could not be removed.')}`);
  const { error } = await (await createClient()).rpc('admin_anonymise_customer', { p_user: id });
  if (error) redirect(`${back}?error=${encodeURIComponent(error.message.includes('open_items') ? 'Cancel or complete this customer\'s open bookings and orders first.' : error.message.includes('not_a_customer') ? 'Only customer accounts can be erased here.' : 'Only a Super Admin can erase a customer.')}`);
  const svc = createServiceClient(); const bucket = svc.storage.from('assessment-documents');
  const { data: folders } = await bucket.list(id);                                    // <customer>/<assessment>/<file>
  for (const f of folders ?? []) { const { data: files } = await bucket.list(`${id}/${f.name}`); if (files?.length) await bucket.remove(files.map((x) => `${id}/${f.name}/${x.name}`)); }
  await svc.auth.admin.updateUserById(id, { email: `deleted+${id}@deleted.invalid`, password: `${randomUUID()}${randomUUID()}`, ban_duration: '876000h', user_metadata: {} });
  revalidatePath('/admin/customers'); redirect(`${back}?saved=1`);
}
