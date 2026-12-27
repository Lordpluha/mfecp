import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { initialProps, reviewCard, STATIC_REMOTES } from '@poc/contract'
import { Shop } from '../../shop'

export const revalidate = 2
export const dynamicParams = false
export const generateStaticParams = () => STATIC_REMOTES.map((remote) => ({ remote }))

/** ISR: rendered again in the background. During an outage Next.js keeps the last good page. */
export default async function Page({ params }: PageProps<'/isr/[remote]'>) {
  const { remote } = await params
  const ssr = await renderRemoteComponent(reviewCard(remote), initialProps, {
    onError: (error) => {
      throw error
    },
  })
  return <Shop remote={remote} ssr={ssr} />
}
