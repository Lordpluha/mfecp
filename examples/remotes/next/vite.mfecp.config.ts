import { mfecpBuild } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Next.js cannot build these modules itself. Vite does it first, and Next.js ships them as public files.
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    react(),
    mfecpBuild({
      name: 'reviews-next',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
    }),
  ],
  build: { outDir: 'public/mfecp', emptyOutDir: true },
})
