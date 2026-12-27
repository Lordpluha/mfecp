import { mfecp } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a React of its own for development.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    react(),
    mfecp({
      name: 'reviews-react',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
      server: '/api/mfecp',
      origin: 'http://localhost:4201',
    }),
  ],
})
