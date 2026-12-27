import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { initialProps, reviewCard } from '@poc/contract'
import { Shop } from './shop'

/** SSR: reading the query makes the page dynamic, so the remote is asked for every request. */
export default async function Page({ searchParams }: PageProps<'/'>) {
  const remote = String((await searchParams).remote ?? 'react')
  const ssr = await renderRemoteComponent(reviewCard(remote), initialProps)
  return <Shop remote={remote} ssr={ssr} />
}
