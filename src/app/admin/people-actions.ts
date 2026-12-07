'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { hasPermission } from '@/lib/auth/session';
import { isServiceRoleConfigured, siteUrl } from '@/lib/env';
import { friendlyBookingError } from '@/lib/booking-errors';

const uuid = z.string().uuid(); const err = (m: string) => `error=${encodeURIComponent(m)}`;
const go = (path: string, q: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}${q}`);

export async function setUserStatusAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('user_id')); const status = z.enum(['active', 'deactivated']).parse(fd.get('status')); const back = String(fd.get('back') ?? '/admin/users').startsWith('/admin/') ? String(fd.get('back')) : '/admin/users';
  const { error } = await (await createClient()).rpc('admin_set_user_status', { p_user: id, p_status: status });
  if (error) go(back, err(error.message.includes('own account') ? 'You cannot change your own account status.' : 'Not allowed.'));
  if (isServiceRoleConfigured) await createServiceClient().auth.admin.updateUserById(id, { ban_duration: status === 'active' ? 'none' : '876000h' });   // also revoke sign-in at the auth layer
  revalidatePath('/admin/users'); go(back, 'saved=1');
}
export async function setAdminRoleAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('user_id')); const role = z.enum(['super_admin', 'premium_admin', 'operations_admin']).parse(fd.get('role')); const grant = fd.get('grant') === 'true';
  const { error } = await (await createClient()).rpc('admin_set_role', { p_user: id, p_role: role, p_grant: grant });
  revalidatePath('/admin/users'); go('/admin/users', error ? err(error.message.includes('own Super Admin') ? 'You cannot remove your own Super Admin role.' : 'Only a Super Admin can change roles.') : 'saved=1');
}
const newAdmin = z.object({ full_name: z.string().trim().min(2).max(120), email: z.string().trim().toLowerCase().email(), role: z.enum(['premium_admin', 'operations_admin']) });
export async function createAdminUserAction(fd: FormData): Promise<void> {
  const p = newAdmin.safeParse(Object.fromEntries(fd)); if (!p.success) go('/admin/users', err('Enter a name, a valid email and a role.'));
  if (!isServiceRoleConfigured) go('/admin/users', err('The server is missing SUPABASE_SERVICE_ROLE_KEY.'));
  const supabase = await createClient(); const { data: isSuper } = await supabase.rpc('has_permission', { p: 'users.manage' });
  const { data: roles } = await supabase.from('user_roles').select('role_key'); if (!isSuper || !(roles ?? []).some((r) => r.role_key === 'super_admin')) go('/admin/users', err('Only a Super Admin can create administrator accounts.'));
  const svc = createServiceClient(); const v = p.data!;
  const { data: created, error } = await svc.auth.admin.createUser({ email: v.email, password: `${randomUUID()}${randomUUID()}`, email_confirm: true, user_metadata: { full_name: v.full_name } });
  if (error || !created.user) go('/admin/users', err(error?.message.includes('already') ? 'That email already has an account.' : 'Could not create the account.'));
  const { error: re } = await supabase.rpc('admin_set_role', { p_user: created.user!.id, p_role: v.role, p_grant: true });
  if (re) { await svc.auth.admin.deleteUser(created.user!.id); go('/admin/users', err('Could not assign the role.')); }
  const { error: mail } = await svc.auth.resetPasswordForEmail(v.email, { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` });
  revalidatePath('/admin/users'); go('/admin/users', mail ? 'created=nomail' : 'created=1');
}
export async function setRolePermissionAction(fd: FormData): Promise<void> {
  const role = z.enum(['premium_admin', 'operations_admin']).parse(fd.get('role')); const perm = z.string().min(3).max(60).parse(fd.get('permission')); const grant = fd.get('grant') === 'true';
  const { error } = await (await createClient()).rpc('admin_set_role_permission', { p_role: role, p_permission: perm, p_grant: grant });
  revalidatePath('/admin/roles'); go('/admin/roles', error ? err('Only a Super Admin can change permissions.') : 'saved=1');
}
export async function adminRescheduleAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); const start = String(fd.get('starts_at') ?? ''); if (!start) go(`/admin/appointments/${id}`, err('Choose a new time.'));
  const { data, error } = await (await createClient()).rpc('reschedule_appointment', { p_id: id, p_new_start: start });
  revalidatePath('/admin/appointments'); if (error || !data) go(`/admin/appointments/${id}`, err(friendlyBookingError(error?.message))); redirect(`/admin/appointments/${data}?saved=1`);
}
const bc = z.object({ audience: z.enum(['customers', 'nutritionists', 'everyone']), title: z.string().trim().min(2).max(120), body: z.string().trim().max(1000).optional(), link: z.string().trim().regex(/^\/[A-Za-z0-9/_?=&.-]*$/).optional().or(z.literal('')) });
export async function broadcastAction(fd: FormData): Promise<void> {
  const p = bc.safeParse(Object.fromEntries(fd)); if (!p.success) go('/admin/announcements', err('Enter a title. A link must be a path inside the site, like /shop.'));
  const { data, error } = await (await createClient()).rpc('admin_broadcast', { p_audience: p.data!.audience, p_title: p.data!.title, p_body: p.data!.body ?? '', p_link: p.data!.link || undefined });
  go('/admin/announcements', error ? err('You do not have permission to send announcements.') : `sent=${data}`);
}
void hasPermission;
