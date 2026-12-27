// Runs a command while the built remotes are up, because static pages are rendered during the build.
// Usage: node examples/serve/with-remotes.ts <command> [arguments]
import { type ChildProcess, spawn } from 'node:child_process'
import { STATIC_REMOTES, reviewCard } from '../contract/index.ts'

const servers: ChildProcess[] = STATIC_REMOTES.map((remote) =>
  // A process group of its own, so that stopping it also stops what pnpm has started.
  spawn('pnpm', ['--filter', `@poc/remote-${remote}`, 'run', 'start'], { detached: true, stdio: 'ignore' }),
)

async function isUp(url: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await fetch(url).then((response) => response.ok, () => false)) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`${url} did not start. Were the remotes built?`)
}

try {
  await Promise.all(STATIC_REMOTES.map((remote) => isUp(reviewCard(remote).manifest)))
  const [command, ...args] = process.argv.slice(2)
  process.exitCode = await new Promise<number>((resolve) =>
    spawn(command!, args, { stdio: 'inherit' }).on('exit', (code) => resolve(code ?? 1)),
  )
} finally {
  for (const { pid } of servers) if (pid) process.kill(-pid)
}
