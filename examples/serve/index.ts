// Production server of the example remotes: static files with CORS, and the render endpoint.
import { readdir, readFile } from 'node:fs/promises'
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
const { handler } = await import(pathToFileURL(resolve('dist-server', bundle!)).href)

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  if (url.pathname.startsWith('/api/mfecp/')) {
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
      // Names in /assets/ contain a hash, everything else can change in place.
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    response.end(content)
  } catch {
    response.writeHead(404).end()
  }
}).listen(Number(process.argv[2]))
