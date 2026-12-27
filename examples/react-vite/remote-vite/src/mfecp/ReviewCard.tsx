import type { ContractProps } from '@lordpluha/mfecp-react/remote'
import { lazy, Suspense, useState, version } from 'react'
import type { ReviewCardContract } from './contract'
import styles from './ReviewCard.module.css'
import star from './star.svg?no-inline'

const Details = lazy(() => import('./Details'))

export function ReviewCard({ product, onRate }: ContractProps<ReviewCardContract>) {
  const [stars, setStars] = useState(0)
  const [open, setOpen] = useState(false)

  return (
    <article className={styles.card} data-testid="card">
      <strong data-testid="product">Rate {product}</strong>
      <div>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`${value} stars`}
            aria-pressed={value <= stars}
            className={styles.star}
            onClick={() => {
              setStars(value)
              onRate?.({ stars: value })
            }}
          >
            <img src={star} alt="" width={20} height={20} />
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setOpen(true)}>
        Show details
      </button>
      <Suspense fallback={<p>Loading details…</p>}>{open && <Details />}</Suspense>
      <small data-testid="remote-react">Remote React {version}</small>
    </article>
  )
}
