import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { RegisterSW } from '@/components/site/RegisterSW';
import { display, sans } from '@/lib/fonts';

export const metadata: Metadata = {
  title: { default: 'Diet Aid Nutrition Consultants', template: '%s | Diet Aid' },
  description: 'Professional nutrition consultations, personalised meal plans and wellness products in Uganda and online.',
  applicationName: 'Diet Aid',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Diet Aid', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon.svg', apple: '/icons/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#176B45', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="flex min-h-screen flex-col">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
