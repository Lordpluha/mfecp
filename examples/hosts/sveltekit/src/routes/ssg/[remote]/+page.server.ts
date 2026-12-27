import { renderRemoteComponent } from '@lordpluha/mfecp-svelte/server'
import { initialProps, reviewCard, STATIC_REMOTES } from '@poc/contract'
import type { EntryGenerator, PageServerLoad } from './$types'

/** SSG */
export const prerender = true
export const entries: EntryGenerator = () => STATIC_REMOTES.map((remote) => ({ remote }))

export const load: PageServerLoad = async ({ params }) => ({
  remote: params.remote,
  ssr: await renderRemoteComponent(reviewCard(params.remote), initialProps),
})
