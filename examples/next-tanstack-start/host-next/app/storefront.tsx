'use client'

import { useState, version } from 'react'
import { OfflineCard, ProductCard } from './remotes'

export function Storefront() {
  const [amount, setAmount] = useState(249)
  const [highlighted, setHighlighted] = useState(false)
  const [visible, setVisible] = useState(true)
  const [cart, setCart] = useState<string[]>([])

  return (
    <>
      <p data-testid="host-react">Host React {version}</p>
      <p>
        <button type="button" onClick={() => setAmount((value) => value + 10)}>
          Raise price
        </button>{' '}
        <button type="button" onClick={() => setHighlighted((value) => !value)}>
          Toggle highlight
        </button>{' '}
        <button type="button" onClick={() => setVisible((value) => !value)}>
          Toggle card
        </button>{' '}
        <button type="button" onClick={() => setAmount(-1)}>
          Break the remote
        </button>
      </p>
      <section data-testid="remote">
        {visible && (
          <ProductCard
            sku="A1"
            title="Turntable"
            price={{ amount, currency: 'EUR' }}
            highlighted={highlighted}
            onAddToCart={({ sku, quantity }) => setCart((items) => [...items, `${quantity} × ${sku}`])}
            fallback={<p>Loading the card…</p>}
            errorFallback={(error, retry) => (
              <p role="alert">
                {error.code}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAmount(249)
                    retry()
                  }}
                >
                  Retry
                </button>
              </p>
            )}
          />
        )}
      </section>
      <p data-testid="cart">Cart: {cart.join(', ') || 'empty'}</p>
      <section data-testid="offline">
        <OfflineCard
          sku="B2"
          title="Amplifier"
          price={{ amount: 99, currency: 'EUR' }}
          errorFallback={(error) => <p role="alert">{error.code}</p>}
        />
      </section>
    </>
  )
}
