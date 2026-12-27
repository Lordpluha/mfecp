import { renderRemoteComponent } from '@lordpluha/mfecp-svelte/server'
import { initialProps, reviewCard } from '#lib/remotes'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ url }) => {
  const remote = url.searchParams.get('remote') ?? 'react'
  return { remote, ssr: await renderRemoteComponent(reviewCard(remote), initialProps) }
}
