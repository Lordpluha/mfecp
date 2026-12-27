import { useState } from 'react'
import { ReviewCard } from './remotes'

export function App() {
  const [product, setProduct] = useState('Turntable')
  const [note, setNote] = useState(true)
  const [visible, setVisible] = useState(true)
  const [last, setLast] = useState<number>()

  return (
    <main>
      <h1>Shop, running on React</h1>
      <button type="button" onClick={() => setProduct('Amplifier')}>Next product</button>{' '}
      <button type="button" onClick={() => setNote((value) => !value)}>Toggle note</button>{' '}
      <button type="button" onClick={() => setVisible((value) => !value)}>Toggle card</button>{' '}
      <button type="button" onClick={() => setProduct('crash')}>Break the remote</button>
      {visible && (
        <ReviewCard
          product={product}
          {...(note && { note: 'Sale' })}
          onRate={({ stars }) => setLast(stars)}
          fallback={<p>Loading reviews…</p>}
          errorFallback={(error, retry) => (
            <p role="alert">
              {error.code}{' '}
              <button
                type="button"
                onClick={() => {
                  setProduct('Speaker')
                  retry()
                }}
              >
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
