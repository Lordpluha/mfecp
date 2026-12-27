import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // Only for this workspace: the linked MFECP package has a Svelte of its own for development.
  resolve: { dedupe: ['svelte'] },
  plugins: [sveltekit({ adapter: adapter() })],
})
