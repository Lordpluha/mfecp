import { createFileRoute } from '@tanstack/react-router'

const STOCK: Record<string, number> = { A1: 7, B2: 3 }

export const Route = createFileRoute('/api/stock/$sku')({
  server: {
    handlers: {
      GET: ({ params }) =>
        Response.json(
          { sku: params.sku, stock: STOCK[params.sku] ?? 0 },
          // Public data. A real remote should list its hosts.
          { headers: { 'access-control-allow-origin': '*' } },
        ),
    },
  },
})
