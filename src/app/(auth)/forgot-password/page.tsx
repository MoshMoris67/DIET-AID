import { ForgotForm } from '@/components/site/AuthForms';
export const metadata = { title: 'Forgot password' };
export default function Page() { return (<><h1 className="text-3xl font-bold">Reset your password</h1><p className="mb-6 mt-1 text-sm text-ink-muted">Enter your email and we will send you a reset link.</p><ForgotForm /></>); }
