// Runs the browser tests with the last release on one side and the working tree on the other, because
// hosts and remotes are never deployed at the same moment.
// Usage: node scripts/test-skew.mjs [tag]. Needs `pnpm build` first.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const run = (cwd, command, args, env = {}) =>
  execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } })
const tag =
  process.argv[2] ?? execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], { cwd: root, encoding: 'utf8' }).trim()
const previous = mkdtempSync(join(tmpdir(), 'mfecp-previous-'))

try {
  console.log(`Previous release: ${tag}`)
  run(root, 'git', ['worktree', 'add', '--detach', previous, tag])
  run(previous, 'pnpm', ['install', '--frozen-lockfile'])
  run(previous, 'pnpm', ['build'])
  for (const side of ['remote', 'host'])
    for (const [suite, files] of [['csr', ['csr']], ['ssr', ['ssr']]]) {
      console.log(`\n${side}s of ${tag}, the rest from here: ${suite}`)
      // Contracts have their own test, and only the current remotes publish them.
      run(root, 'pnpm', ['--filter', '@poc/e2e', 'exec', 'playwright', 'test', ...files, '--grep-invert', 'publishes the same contract'], {
        PREVIOUS: previous,
        PREVIOUS_SIDE: side,
        SUITE: suite,
      })
    }
} finally {
  run(root, 'git', ['worktree', 'remove', '--force', previous])
  rmSync(previous, { recursive: true, force: true })
}
