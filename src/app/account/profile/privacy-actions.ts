'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
export async function requestDeletionAction(): Promise<void> {
  const { error } = await (await createClient()).rpc('request_account_deletion');
  redirect(`/account/profile?deletion=${error ? 'error' : 'requested'}`);
}
