import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

const project = (name: string, include: string, conditions: string[]) => ({
  plugins: [svelte({ configFile: false as const })],
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: { name, include: [include], environment: name === 'browser' ? 'happy-dom' : 'node' },
})

export default defineConfig({
  test: {
    // Svelte has one runtime for browsers and one for servers, and compiles for one of them.
    projects: [
      project('browser', 'test/*.browser.test.ts', ['browser', 'svelte', 'module', 'import', 'default']),
      project('server', 'test/*.server.test.ts', ['node', 'svelte', 'module', 'import', 'default']),
    ],
  },
})
