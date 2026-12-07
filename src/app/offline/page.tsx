import { ButtonLink } from '@/components/ui';
export const metadata = { title: 'Offline' };
export default function Offline() {
  return (<div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center"><h1 className="text-3xl font-bold">You&apos;re offline</h1><p className="mt-3 text-ink-muted">Diet Aid needs a connection to load your appointments and records. Please reconnect and try again.</p><ButtonLink href="/" className="mt-6">Try again</ButtonLink></div>);
}
