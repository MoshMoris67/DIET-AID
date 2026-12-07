import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Diet Aid Nutrition Consultants', short_name: 'Diet Aid', description: 'Book nutritionists, follow meal plans and shop wellness products.',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#176B45', orientation: 'portrait-primary',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Find a nutritionist', url: '/nutritionists' }, { name: 'Shop', url: '/shop' }],
  };
}
