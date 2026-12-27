'use client'

import type { ServerRendered } from '@lordpluha/mfecp-react/host'
import { initialProps } from '@poc/contract'
import { useState } from 'react'
import { cards } from './cards'

export function Shop({ remote, ssr }: { remote: string; ssr?: ServerRendered }) {
  const [product, setProduct] = useState(initialProps.product)
  const [last, setLast] = useState<number>()
  const ReviewCard = cards[remote]!

  return (
    <main>
      <h1>Shop, server-rendered by Next.js</h1>
      <button type="button" onClick={() => setProduct('Amplifier')}>
        Next product
      </button>
      <ReviewCard
        product={product}
        note={initialProps.note}
        onRate={({ stars }) => setLast(stars)}
        ssr={ssr}
        fallback={<p>Loading reviews…</p>}
        errorFallback={(error) => <p role="alert">{error.code}</p>}
      />
      <p data-testid="last">Last rating: {last ?? 'none'}</p>
    </main>
  )
}
