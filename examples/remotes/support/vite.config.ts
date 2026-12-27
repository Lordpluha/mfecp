import { mfecp } from '@lordpluha/mfecp-vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { createApi } from './api.ts'

/** Runs the API next to the static files, on an origin of its own. */
const api = (): Plugin => {
  const start = ({ httpServer }: { httpServer: { on(event: 'close', listener: () => void): unknown } | null }) => {
    const server = createApi().listen(4262)
    httpServer?.on('close', () => server.close())
  }
  return { name: 'support-api', configureServer: start, configurePreviewServer: start }
}

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a React of its own for development.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [
    react(),
    api(),
    mfecp({
      name: 'support',
      version: '0.1.0',
      exposes: {
        SupportForm: './src/mfecp/SupportForm.expose.ts',
        // The same component without a render endpoint, for the tests of server-side hosts.
        ReviewCard: '../react/src/mfecp/ReviewCard.expose.ts',
      },
    }),
  ],
})
