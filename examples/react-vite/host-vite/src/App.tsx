import { useState, version } from 'react'
import { ReviewCard } from './remotes'

export function App() {
  const [product, setProduct] = useState('Turntable')
  const [visible, setVisible] = useState(true)
  const [last, setLast] = useState<number>()

  return (
    <main>
      <h1>Shop, running on React + Vite</h1>
      <p data-testid="host-react">Host React {version}</p>
      <button type="button" onClick={() => setProduct('Amplifier')}>
        Next product
      </button>{' '}
      <button type="button" onClick={() => setVisible((value) => !value)}>
        Toggle card
      </button>
      {visible && (
        <ReviewCard
          product={product}
          onRate={({ stars }) => setLast(stars)}
          fallback={<p>Loading reviews…</p>}
          errorFallback={(error, retry) => (
            <p role="alert">
              {error.code}{' '}
              <button type="button" onClick={retry}>
                Retry
              </button>
            </p>
          )}
        />
      )}
      <p data-testid="last">Last rating: {last ?? 'none'}</p>
    </main>
  )
}
