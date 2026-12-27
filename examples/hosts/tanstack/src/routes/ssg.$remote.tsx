import { createFileRoute } from '@tanstack/react-router'
import { renderCard } from '../render-card'
import { Shop } from '../shop'

/** SSG: listed under `prerender` in vite.config.ts, and rendered during the build. */
export const Route = createFileRoute('/ssg/$remote')({
  loader: async ({ params }) => ({ remote: params.remote, ssr: await renderCard({ data: params.remote }) }),
  component: function Static() {
    return <Shop {...Route.useLoaderData()} />
  },
})
