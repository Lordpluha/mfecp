import { createFileRoute } from '@tanstack/react-router'
import { renderCard } from '../render-card'
import { Shop } from '../shop'

/** SSR */
export const Route = createFileRoute('/')({
  validateSearch: (search): { remote?: string } => ({ remote: search.remote ? String(search.remote) : undefined }),
  loaderDeps: ({ search }) => ({ remote: search.remote ?? 'react' }),
  loader: async ({ deps }) => ({ remote: deps.remote, ssr: await renderCard({ data: deps.remote }) }),
  component: function Index() {
    return <Shop {...Route.useLoaderData()} />
  },
})
