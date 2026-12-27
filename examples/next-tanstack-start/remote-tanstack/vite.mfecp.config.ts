import { mfecpBuild } from '@lordpluha/mfecp-vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import mfecp from './mfecp.config.ts'

// Runs before the app build, which then ships `public/mfecp` as static files.
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [viteReact(), mfecpBuild(mfecp)],
  build: { outDir: 'public/mfecp', emptyOutDir: true },
})
