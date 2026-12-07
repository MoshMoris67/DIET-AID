import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export type RoleKey = 'super_admin' | 'premium_admin' | 'operations_admin' | 'nutritionist' | 'customer';
export const ADMIN_ROLES: RoleKey[] = ['super_admin', 'premium_admin', 'operations_admin'];

export type SessionUser = {
  id: string; email: string; fullName: string; status: 'active' | 'suspended' | 'deactivated'; roles: RoleKey[];
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from('user_profiles').select('full_name,email,status').eq('id', user.id).maybeSingle(),
    supabase.from('user_roles').select('role_key').eq('user_id', user.id),
  ]);
  if (!profile) return null;
  return { id: user.id, email: profile.email, fullName: profile.full_name, status: profile.status, roles: (roles ?? []).map((r) => r.role_key as RoleKey) };
});

export function homePathFor(roles: RoleKey[]): string {
  if (roles.some((r) => ADMIN_ROLES.includes(r))) return '/admin';
  if (roles.includes('nutritionist')) return '/nutritionist';
  return '/account';
}

/** Gate for pages. Authorisation is ALSO enforced by RLS/RPCs; this is the first line, not the only one. */
export async function requireRole(allowed: RoleKey[], next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  if (user.status !== 'active') redirect('/login?error=account_inactive');
  if (!user.roles.some((r) => allowed.includes(r))) redirect(homePathFor(user.roles));
  return user;
}

export async function hasPermission(key: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('has_permission', { p: key });
  return data === true;
}
export async function requirePermission(key: string): Promise<SessionUser> {
  const user = await requireRole(ADMIN_ROLES);
  if (!(await hasPermission(key))) redirect('/admin?error=forbidden');
  return user;
}
