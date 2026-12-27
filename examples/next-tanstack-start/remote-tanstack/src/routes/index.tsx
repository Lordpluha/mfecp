import { createFileRoute } from '@tanstack/react-router'
import { ProductCard } from '../mfecp/ProductCard'

export const Route = createFileRoute('/')({ component: Home })

/** The remote uses the same component natively, with SSR and without MFECP. */
function Home() {
  return (
    <main>
      <h1>Catalog, running standalone</h1>
      <ProductCard sku="A1" title="Turntable" price={{ amount: 249, currency: 'EUR' }} />
    </main>
  )
}
