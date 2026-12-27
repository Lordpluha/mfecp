import { Storefront } from './storefront'

/** A Server Component: only `Storefront` ships to the browser. */
export default function Page() {
  return (
    <main>
      <h1>Shop, running on Next.js App Router</h1>
      <Storefront />
    </main>
  )
}
