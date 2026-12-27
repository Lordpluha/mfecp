import { mfecp } from '@lordpluha/mfecp-vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Vue of its own for development.
  resolve: { dedupe: ['vue'] },
  plugins: [
    vue(),
    mfecp({
      name: 'reviews-vue',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
      server: '/api/mfecp',
      origin: 'http://localhost:4211',
    }),
  ],
})
