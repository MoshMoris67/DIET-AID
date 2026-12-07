import { ResetForm } from '@/components/site/AuthForms';
export const metadata = { title: 'Choose a new password' };
export default function Page() { return (<><h1 className="text-3xl font-bold">Choose a new password</h1><p className="mb-6 mt-1 text-sm text-ink-muted">Nutritionists invited by an administrator also use this page to set their first password.</p><ResetForm /></>); }
