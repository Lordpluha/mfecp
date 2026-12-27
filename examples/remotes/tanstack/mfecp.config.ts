import type { MfecpOptions } from '@lordpluha/mfecp-vite'

export default {
  name: 'reviews-tanstack',
  version: '0.1.0',
  exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
  server: '/api/mfecp',
  origin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:4241',
} satisfies MfecpOptions
