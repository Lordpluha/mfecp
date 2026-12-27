import { createFileRoute } from '@tanstack/react-router'
import { handler } from 'virtual:mfecp-server'

/** Renders the exposed components for host servers. */
export const Route = createFileRoute('/api/mfecp/$name')({
  server: { handlers: { POST: ({ request }) => handler(request) } },
})
