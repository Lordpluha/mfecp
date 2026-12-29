// Installs the packed packages into a clean project with every package manager, and builds a page.
// Usage: node scripts/test-install.mjs [npm pnpm yarn yarn-classic bun]
// Needs `pnpm build:packages` first. Everything except @lordpluha/* comes from the public registry.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = join(import.meta.dirname, '..')
const work = await mkdtemp(join(tmpdir(), 'mfecp-install-'))

/** A scoped registry, as in .npmrc for GitHub Packages. Yarn Berry has its own file. */
const npmrc = (registry) => ({ '.npmrc': `@lordpluha:registry=${registry}\n` })
const MANAGERS = {
  npm: { command: ['npm', 'install', '--no-audit', '--no-fund'], files: npmrc },
  pnpm: { command: ['npx', '-y', 'pnpm@latest', 'install', '--ignore-scripts'], files: npmrc },
  yarn: {
    command: ['npx', '-y', '@yarnpkg/cli-dist@latest', 'install'],
    // Yarn holds back fresh versions of packages that are not approved.
    // It defaults to Plug'n'Play, which gives the strictest check of declared dependencies.
    files: (registry) => ({
      '.yarnrc.yml': `npmScopes:\n  lordpluha:\n    npmRegistryServer: "${registry}"\nunsafeHttpWhitelist: ["localhost"]\nenableTelemetry: false\nenableImmutableInstalls: false\nenableGlobalCache: false\nnpmPreapprovedPackages: ["@lordpluha/*"]\n`,
      'yarn.lock': '',
    }),
    node: ['npx', '-y', '@yarnpkg/cli-dist@latest', 'node'],
  },
  'yarn-classic': { command: ['npx', '-y', 'yarn@1', 'install', '--ignore-scripts', '--ignore-engines'], files: npmrc },
  bun: { command: ['npx', '-y', 'bun@latest', 'install'], files: npmrc },
}

async function pack() {
  const packages = {}
  for (const directory of await readdir(join(root, 'packages'))) {
    const cwd = join(root, 'packages', directory)
    // pnpm replaces `workspace:*` with real versions, as it does when it publishes.
    const { stdout } = await run('pnpm', ['pack', '--json', '--pack-destination', work], { cwd })
    const file = JSON.parse(stdout).filename.split('/').pop()
    const { stdout: text } = await run('tar', ['-xzOf', join(work, file), 'package/package.json'])
    packages[JSON.parse(text).name] = { manifest: JSON.parse(text), file }
  }
  return packages
}

async function serve(packages) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(request.url.slice(1).split('?')[0])
    const packed = Object.values(packages).find(({ file }) => path === `-/${file}`)
    if (packed) return response.end(await readFile(join(work, packed.file)))
    const item = packages[path]
    if (!item) return response.writeHead(404).end('{}')
    const content = await readFile(join(work, item.file))
    const { version } = item.manifest
    const dist = {
      tarball: `http://localhost:${server.address().port}/-/${item.file}`,
      integrity: `sha512-${createHash('sha512').update(content).digest('base64')}`,
      shasum: createHash('sha1').update(content).digest('hex'),
    }
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({ name: path, 'dist-tags': { latest: version }, versions: { [version]: { ...item.manifest, dist } } }),
    )
  })
  await new Promise((resolve) => server.listen(0, resolve))
  return server
}

const PROJECT = {
  'index.html': '<script type="module" src="/main.js"></script>',
  'main.js': `import { createRemoteComponent as react } from '@lordpluha/mfecp-react/host'
import { createRemoteComponent as vue } from '@lordpluha/mfecp-vue/host'
import { createRemoteComponent as svelte } from '@lordpluha/mfecp-svelte/host'
const reference = { manifest: 'https://reviews.example.com/mfecp/manifest.json', name: 'Card' }
console.log(react(reference), vue(reference), svelte(reference))
`,
  'card.ts': `import { exposeVue } from '@lordpluha/mfecp-vue/remote'
import { h } from 'vue'
export default exposeVue<{ props: { text: string }; events: {} }>({ props: ['text'], render() { return h('b', (this as any).text) } }, { name: 'Card', events: {} })
`,
  'Badge.svelte': `<script>let { text } = $props()</script>
<i>{text}</i>
`,
  'badge.js': `import { exposeSvelte } from '@lordpluha/mfecp-svelte/remote'
import Badge from './Badge.svelte'
export default exposeSvelte(Badge, { name: 'Badge', events: {} })
`,
  'vite.config.js': `import { mfecp } from '@lordpluha/mfecp-vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
export default {
  plugins: [svelte(), mfecp({ name: 'app', version: '1.0.0', exposes: { Card: './card.ts', Badge: './badge.js' }, server: '/api/mfecp', origin: 'https://app.example.com' })],
}
`,
  'plain.js': `import { exposeReact } from '@lordpluha/mfecp-react/remote'
import { createElement } from 'react'
export default exposeReact(({ text }) => createElement('u', null, text), { name: 'Plain', events: {} })
`,
  // One process for all steps, because Plug'n'Play replaces Node's resolution.
  'check.js': `import { readdir } from 'node:fs/promises'
import { check, pull } from '@lordpluha/mfecp-cli'
import { MfecpPlugin } from '@lordpluha/mfecp-webpack'
import { rspack } from '@rspack/core'
import { build, createServer } from 'vite'
import webpack from 'webpack'
await build({ logLevel: 'warn' })
await build({ logLevel: 'warn', build: { ssr: 'virtual:mfecp-server', outDir: 'server' } })
const manifest = 'dist/mfecp/manifest.json'
if (!(await pull(manifest)).source.includes('text: string')) throw new Error('the contract was not published')
if ((await check(manifest, manifest)).length) throw new Error('a contract must fit itself')
const [file] = (await readdir('server')).filter((name) => name.endsWith('.js'))
const { handler } = await import(new URL('server/' + file, import.meta.url))
const dev = await createServer({ logLevel: 'warn', server: { port: 0 } })
await dev.listen()
const devOrigin = 'http://localhost:' + dev.httpServer.address().port
for (const [mode, send] of [['build', handler], ['dev', (request) => fetch(request)]])
  for (const [name, tag] of [['Card', 'b'], ['Badge', 'i']]) {
    const body = JSON.stringify({ protocol: '0.1', id: 'x', props: { text: 'It works' } })
    const response = await send(new Request(devOrigin + '/api/mfecp/' + name, { method: 'POST', body }))
    const { html } = await response.json()
    if (!html?.includes('<' + tag + '>It works</' + tag + '>')) throw new Error(mode + ', ' + name + ': unexpected HTML ' + html)
  }
await dev.close()
const options = { name: 'app', version: '1.0.0', exposes: { Plain: './plain.js' }, server: '/api/mfecp', origin: 'https://app.example.com' }
for (const [name, bundler] of Object.entries({ webpack, rspack })) {
  const path = (folder) => ({ path: process.cwd() + '/' + name + '/' + folder })
  const configs = [{ output: path('mfecp') }, { target: 'node', output: path('server') }]
  const stats = await new Promise((resolve, reject) =>
    bundler(configs.map((config) => ({ ...config, mode: 'production', plugins: [new MfecpPlugin(options)] })), (error, stats) => (error ? reject(error) : resolve(stats))))
  if (stats.hasErrors()) throw new Error(stats.toString())
  const { handler } = await import(new URL(name + '/server/server.js', import.meta.url))
  const body = JSON.stringify({ protocol: '0.1', id: 'x', props: { text: 'It works' } })
  const { html } = await (await handler(new Request('https://app.example.com/api/mfecp/Plain', { method: 'POST', body }))).json()
  if (!html?.includes('<u>It works</u>')) throw new Error(name + ': unexpected HTML ' + html)
}
await import('@lordpluha/mfecp-react/server')
process.argv = ['node', 'mfecp', 'check', manifest, 'missing.json']
await import('mfecp/cli.js')
if (process.exitCode !== 2) throw new Error('mfecp did not run the CLI')
process.exitCode = 0
`,
}

async function check(name, registry, packages) {
  const { command, files, node = ['node'] } = MANAGERS[name]
  const cwd = join(work, name)
  await mkdir(cwd)
  const version = (item) => packages[`@lordpluha/mfecp-${item}`].manifest.version
  const manifest = {
    name: 'install-test',
    private: true,
    type: 'module',
    dependencies: {
      ...Object.fromEntries(['cli', 'react', 'vue', 'svelte', 'vite', 'webpack'].map((item) => [`@lordpluha/mfecp-${item}`, version(item)])),
      // Without a scope, so the local registry does not get asked for it.
      mfecp: `${registry}-/${packages.mfecp.file}`,
      '@sveltejs/vite-plugin-svelte': '^7.4.0',
      '@rspack/core': '^2.3.7',
      react: '^19.3.1',
      'react-dom': '^19.3.1',
      svelte: '^5.63.0',
      vite: '^8.4.6',
      vue: '^3.5.48',
      webpack: '^5.114.4',
    },
  }
  for (const [file, content] of Object.entries({ ...PROJECT, 'package.json': JSON.stringify(manifest), ...files(registry) }))
    await writeFile(join(cwd, file), content)
  // setup-node's .npmrc refers to the token, and Yarn 1 refuses to start without it.
  const env = { ...process.env, COREPACK_ENABLE_STRICT: '0', CI: '', NODE_AUTH_TOKEN: 'unused' }
  await run(command[0], command.slice(1), { cwd, env, maxBuffer: 1e8 })
  await run(node[0], [...node.slice(1), 'check.js'], { cwd, env, maxBuffer: 1e8 })
}

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MANAGERS)
const packages = await pack()
const server = await serve(packages)
const results = await Promise.all(
  names.map(async (name) => {
    try {
      await check(name, `http://localhost:${server.address().port}/`, packages)
      console.log(`ok    ${name}`)
      return true
    } catch (error) {
      console.log(`FAIL  ${name}\n${error.stdout ?? ''}${error.stderr ?? error.stack}`)
      return false
    }
  }),
)
server.close()
// Set KEEP=1 to look at the projects afterwards.
if (process.env.KEEP) console.log(work)
else await rm(work, { recursive: true, force: true })
process.exitCode = results.every(Boolean) ? 0 : 1
