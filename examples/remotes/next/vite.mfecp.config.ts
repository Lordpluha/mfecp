import { mfecpBuild } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Next.js cannot build these modules itself. Vite does it first: the browser build becomes public files,
// and the server build is what `app/api/mfecp/[name]/route.ts` runs.
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    react(),
    mfecpBuild({
      name: 'reviews-next',
      version: '0.1.0',
      exposes: { ReviewCard: './src/mfecp/ReviewCard.expose.ts' },
      server: '/api/mfecp',
      origin: 'http://localhost:4251',
    }),
  ],
  build: { outDir: 'public/mfecp' },
})
