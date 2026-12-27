import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { initialProps, reviewCard } from '../remotes'
import { Shop } from '../shop'

const renderCard = createServerFn()
  .validator((remote: string) => remote)
  .handler(({ data }) => renderRemoteComponent(reviewCard(data), initialProps))

export const Route = createFileRoute('/')({
  validateSearch: (search): { remote?: string } => ({ remote: search.remote ? String(search.remote) : undefined }),
  loaderDeps: ({ search }) => ({ remote: search.remote ?? 'react' }),
  loader: async ({ deps }) => ({ remote: deps.remote, ssr: await renderCard({ data: deps.remote }) }),
  component: function Index() {
    return <Shop {...Route.useLoaderData()} />
  },
})
