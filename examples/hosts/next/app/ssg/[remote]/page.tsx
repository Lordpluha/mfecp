import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { initialProps, reviewCard, STATIC_REMOTES } from '@poc/contract'
import { Shop } from '../../shop'

export const dynamicParams = false
export const generateStaticParams = () => STATIC_REMOTES.map((remote) => ({ remote }))

/** SSG: the remote is asked once, during the build. An outage fails the build. */
export default async function Page({ params }: PageProps<'/ssg/[remote]'>) {
  const { remote } = await params
  const ssr = await renderRemoteComponent(reviewCard(remote), initialProps, {
    onError: (error) => {
      throw error
    },
  })
  return <Shop remote={remote} ssr={ssr} />
}
