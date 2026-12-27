import type { NextConfig } from 'next'

export default {
  // Next.js does not know Vite's virtual modules. On its own pages a plain path is right.
  turbopack: { resolveAlias: { 'virtual:mfecp-assets': './src/public-url.ts' } },
  headers: async () => [
    {
      source: '/mfecp/:path*',
      headers: [
        { key: 'Access-Control-Allow-Origin', value: '*' },
        { key: 'Cache-Control', value: 'no-cache' },
      ],
    },
    {
      source: '/mfecp/assets/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
} satisfies NextConfig
