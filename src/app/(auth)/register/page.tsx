import type { Metadata } from 'next';
import { RegisterForm } from '@/components/site/AuthForms';
import { NotConfigured } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/env';
export const metadata: Metadata = { title: 'Create account' };
export default function Register() {
  return (<><h1 className="text-3xl font-bold">Create your account</h1><p className="mb-6 mt-1 text-sm text-ink-muted">Customer registration. Nutritionist accounts are created by Diet Aid administrators.</p>
    {!isSupabaseConfigured && <div className="mb-4"><NotConfigured what="Registration" /></div>}<RegisterForm /></>);
}
