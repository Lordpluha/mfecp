import type { MfecpOptions } from '@lordpluha/mfecp-vite'

export default {
  name: 'catalog',
  version: '0.1.0',
  exposes: { ProductCard: './src/mfecp/ProductCard.expose.ts' },
  server: '/api/mfecp',
  origin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:4101',
} satisfies MfecpOptions
