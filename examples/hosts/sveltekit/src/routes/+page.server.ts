import { renderRemoteComponent } from '@lordpluha/mfecp-svelte/server'
import { initialProps, reviewCard } from '@poc/contract'
import type { PageServerLoad } from './$types'

/** SSR */
export const load: PageServerLoad = async ({ url }) => {
  const remote = url.searchParams.get('remote') ?? 'react'
  return { remote, ssr: await renderRemoteComponent(reviewCard(remote), initialProps) }
}
