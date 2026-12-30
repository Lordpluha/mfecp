// Production server of the example remotes: static files with CORS, and the render endpoint.
import { readdir, readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
}
const root = resolve('dist')
const [bundle] = (await readdir('dist-server')).filter((file) => /\.m?js$/.test(file))
const server = resolve('dist-server', bundle!)
/** The version in the URL makes Node load the bundle again after a rebuild in development. */
const load = async () => (await import(`${pathToFileURL(server).href}?v=${(await stat(server)).mtimeMs}`)).handler
let handler = await load()

/** Names in /assets/ contain a hash, and data may be a minute old. Everything else can change in place. */
const cacheControl = (path: string) =>
  path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path.startsWith('/data/') ? 'public, max-age=60' : 'no-cache'

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  if (url.pathname.startsWith('/api/mfecp/')) {
    // While the bundle is being written, the last complete one stays in use.
    handler = (await load().catch(() => undefined)) ?? handler
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk)
    const body = request.method === 'POST' ? { body: Buffer.concat(chunks) } : {}
    const result: Response = await handler(new Request(url, { method: request.method, ...body }))
    response.writeHead(result.status, Object.fromEntries(result.headers))
    return response.end(await result.text())
  }
  const path = decodeURIComponent(url.pathname)
  const file = join(root, path === '/' ? 'index.html' : path)
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside of the root')
    const content = await readFile(file)
    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      // Public files without cookies: any page may read them. See docs/guides/cors.md.
      'access-control-allow-origin': '*',
      'cache-control': cacheControl(path),
    })
    response.end(content)
  } catch {
    response.writeHead(404).end()
  }
}).listen(Number(process.argv[2]))
