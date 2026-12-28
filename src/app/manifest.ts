import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SetlistMaster — Studio pentru Muzicieni',
    short_name: 'SetlistMaster',
    description:
      'Workspace vizual interactiv pentru programe, acorduri, versuri, metronom și mod Live pe scenă.',
    start_url: '/acasa',
    display: 'standalone',
    orientation: 'any',
    background_color: '#F5F4F0',
    theme_color: '#1F1F1D',
    lang: 'ro',
    categories: ['music', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
