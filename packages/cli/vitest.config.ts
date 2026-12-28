import { defineConfig } from 'vitest/config'

// Each test starts the TypeScript compiler. On a busy machine that takes longer than the default of 5 s, and a
// mutation test would count the timeout as a mutant that was found.
export default defineConfig({ test: { testTimeout: 60_000 } })
