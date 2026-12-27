import { renderRemoteComponent } from '@lordpluha/mfecp-react/server'
import { connection } from 'next/server'
import { productCard, turntable } from './catalog'
import { Storefront } from './storefront'

/** A Server Component: only `Storefront` ships to the browser. */
export default async function Page() {
  // Rendered per request. Without this, Next.js would try to prerender the page at build time.
  await connection()
  const ssr = await renderRemoteComponent(productCard, turntable)
  return (
    <main>
      <h1>Shop, running on Next.js App Router</h1>
      <Storefront ssr={ssr} />
    </main>
  )
}
