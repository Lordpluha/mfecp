// The API of the support team. It has cookies, so its CORS rules differ from those of the static files.
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'

/** The pages that may use the API with the user's cookie: two hosts and the remote's own page. */
const PAGES = ['http://localhost:4200', 'http://localhost:4210', 'http://localhost:4261']

export function createApi() {
  const sessions = new Set<string>()
  return createServer(async (request, response) => {
    const { origin = '' } = request.headers
    response.setHeader('vary', 'origin')
    // Also stops forged requests from other sites, because browsers do not let a page fake its origin.
    if (!PAGES.includes(origin)) return response.writeHead(403).end()
    response.setHeader('access-control-allow-origin', origin)
    response.setHeader('access-control-allow-credentials', 'true')
    if (request.method === 'OPTIONS')
      return response
        .writeHead(204, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' })
        .end()

    if (request.method === 'POST' && request.url === '/session') {
      // Stands for the login of the site. In production add `Secure`, and `Domain` for other subdomains.
      const id = randomUUID()
      sessions.add(id)
      return response.writeHead(204, { 'set-cookie': `sid=${id}; HttpOnly; SameSite=Lax; Path=/` }).end()
    }
    if (request.method === 'POST' && request.url === '/messages') {
      const id = /(?:^|; )sid=([^;]+)/.exec(request.headers.cookie ?? '')?.[1]
      if (!id || !sessions.has(id)) return response.writeHead(401).end()
      request.resume()
      return response.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({ id: randomUUID() }))
    }
    response.writeHead(404).end()
  })
}
