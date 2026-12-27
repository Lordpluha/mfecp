import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// A host needs no MFECP plugin.
export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Svelte of its own for development.
  resolve: { dedupe: ['svelte'] },
  plugins: [svelte()],
})
