export const dynamic = 'force-dynamic';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { getSessionUser, homePathFor } from '@/lib/auth/session';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <Header account={user ? { name: user.fullName, href: homePathFor(user.roles) } : null} />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
