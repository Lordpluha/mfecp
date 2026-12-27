import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { initialProps, reviewCard } from './remotes'
import { Shop } from './shop'

export default async function Page({ searchParams }: PageProps<'/'>) {
  const remote = String((await searchParams).remote ?? 'react')
  const ssr = await renderRemoteComponent(reviewCard(remote), initialProps)
  return <Shop remote={remote} ssr={ssr} />
}
