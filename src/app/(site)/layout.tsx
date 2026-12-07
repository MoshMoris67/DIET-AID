export const dynamic = 'force-dynamic';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { getSessionUser, homePathFor } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  let cartCount = 0;
  if (user?.roles.includes('customer')) { const supabase = await createClient(); const { data: c } = await supabase.from('carts').select('id').maybeSingle(); if (c) { const { data: it } = await supabase.from('cart_items').select('quantity').eq('cart_id', c.id); cartCount = (it ?? []).reduce((n, x) => n + x.quantity, 0); } }
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <Header account={user ? { name: user.fullName, href: homePathFor(user.roles) } : null} cartCount={cartCount} />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
