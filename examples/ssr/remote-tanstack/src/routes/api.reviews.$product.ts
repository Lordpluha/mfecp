import { createFileRoute } from '@tanstack/react-router'

const COUNTS: Record<string, number> = { Turntable: 7, Amplifier: 3 }

export const Route = createFileRoute('/api/reviews/$product')({
  server: {
    handlers: {
      GET: ({ params }) =>
        Response.json(
          { count: COUNTS[params.product] ?? 0 },
          // Public data without cookies, so any page may read it.
          { headers: { 'access-control-allow-origin': '*' } },
        ),
    },
  },
})
