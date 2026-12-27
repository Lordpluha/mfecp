import { mfecp } from '@lordpluha/mfecp-vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Svelte of its own for development.
  resolve: { dedupe: ['svelte'] },
  plugins: [
    svelte(),
    mfecp({
      name: 'reviews-svelte',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
      server: '/api/mfecp',
      origin: 'http://localhost:4221',
    }),
  ],
})
