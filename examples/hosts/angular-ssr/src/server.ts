import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node'

const engine = new AngularNodeAppEngine()
const browser = join(import.meta.dirname, '../browser')

export const reqHandler = createNodeRequestHandler(async (request, response) => {
  const path = new URL(request.url ?? '/', 'http://localhost').pathname
  if (extname(path) === '.js' && !path.includes('..')) {
    const content = await readFile(join(browser, path)).catch(() => undefined)
    if (content) return void response.writeHead(200, { 'content-type': 'text/javascript' }).end(content)
  }
  if (/^\/ssg\/\w+\/?$/.test(path)) {
    const page = await readFile(join(browser, path, 'index.html')).catch(() => undefined)
    if (page) return void response.writeHead(200, { 'content-type': 'text/html' }).end(page)
  }
  const result = await engine.handle(request)
  if (result) await writeResponseToNodeResponse(result, response)
  else response.writeHead(404).end()
})

if (isMainModule(import.meta.url)) createServer(reqHandler).listen(Number(process.env['PORT'] ?? 4340))
