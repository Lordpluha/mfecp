// Builds the public site: this page, the client-side hosts and the browser part of every remote, all as static files.
// GitHub Pages runs no server, so render endpoints and hosts that render on a server are not in it.
import { execFile } from 'node:child_process'
import { cp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const BASE = '/mfecp'
const examples = join(import.meta.dirname, '../examples')
const dist = join(import.meta.dirname, 'dist')

const exec = (folder, args, env = {}) =>
  run('pnpm', ['exec', ...args], { cwd: join(examples, folder), env: { ...process.env, ...env }, maxBuffer: 1e8 }).catch((error) => {
    throw new Error(`${folder}: ${error.stdout}${error.stderr}`)
  })

async function edit(file, change) {
  await writeFile(file, change(await readFile(file, 'utf8')))
}

/** An app with Vite's `base` moves to a folder as a whole. */
const viteApp = (kind, name) =>
  exec(`${kind}/${name}`, ['vite', 'build', '--base', `${BASE}/${kind}/${name}/`, '--outDir', join(dist, kind, name), '--emptyOutDir'])

/** These builds hold only the components, and leave `url(/…)` in CSS to the app that serves them. */
async function components(name, args) {
  const base = `${BASE}/remotes/${name}/`
  const out = join(dist, 'remotes', name)
  await cp(join(examples, 'remotes', name, 'public'), out, { recursive: true, filter: (path) => !/\/public\/(mfecp|index\.html)$/.test(path) })
  await exec(`remotes/${name}`, [...args, join(out, 'mfecp')], { PUBLIC_BASE: base })
  for (const file of await readdir(join(out, 'mfecp/assets')))
    if (file.endsWith('.css'))
      await edit(join(out, 'mfecp/assets', file), (css) => css.replace(/url\((['"]?)\/(?!\/)/g, `url($1${base}`))
}

const vite = ['vite', 'build', '--config', 'vite.mfecp.config.ts', '--outDir']
const remotes = {
  ...Object.fromEntries(['react', 'vue', 'svelte', 'angular'].map((name) => [name, () => viteApp('remotes', name)])),
  next: () => components('next', vite),
  tanstack: () => components('tanstack', vite),
  webpack: () => components('webpack', ['webpack', '--mode', 'production', '--config-name', 'components', '--output-path']),
  rspack: () => components('rspack', ['rspack', 'build', '--mode', 'production', '--config-name', 'components', '--output-path']),
}

async function angularHost() {
  const out = join(dist, 'hosts/angular')
  const temporary = join(dist, 'angular-build')
  await exec('hosts/angular', ['ng', 'build', '--base-href', `${BASE}/hosts/angular/`, '--output-path', temporary])
  await rename(join(temporary, 'browser'), out)
  await rm(temporary, { recursive: true })
}

await exec('../site', ['vite', 'build'])
await Promise.all([...Object.values(remotes).map((build) => build()), ...['react', 'vue', 'svelte'].map((name) => viteApp('hosts', name))])
await angularHost()

for (const name of Object.keys(remotes))
  await edit(join(dist, 'remotes', name, 'mfecp/manifest.json'), (json) =>
    // Nothing answers there.
    JSON.stringify(JSON.parse(json), (key, value) => (key === 'render' ? undefined : value), 2),
  )
for (const name of ['react', 'vue', 'svelte', 'angular'])
  await edit(join(dist, 'hosts', name, 'index.html'), (html) =>
    html.replace(
      '<head>',
      `<head><meta name="viewport" content="width=device-width"><script>globalThis.REMOTES_URL = location.origin + '${BASE}/remotes'</script>`,
    ),
  )
console.log('Built site/dist')
