import type { ContractProps } from '@lordpluha/mfecp-react/remote'
import type { ReviewCardContract } from '@poc/contract'
import { lazy, Suspense, useState, version } from 'react'
import { publicUrl } from '@lordpluha/mfecp-webpack/assets'
import styles from './ReviewCard.module.css'
import star from './star.svg'

const Details = lazy(() => import('./Details'))

export function ReviewCard({ product, note, onRate }: ContractProps<ReviewCardContract>) {
  const [stars, setStars] = useState(0)
  const [open, setOpen] = useState(false)

  // Lets the example show failure containment.
  if (product === 'crash') throw new Error('Cannot render this product')

  return (
    <article className={styles.card} data-testid="card">
      <strong data-testid="product">Rate {product}</strong>
      <em data-testid="note">{note ?? 'No note'}</em>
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
      <span className={styles.stamp} data-testid="stamp" />
      <img src={publicUrl('flags/eu.svg')} alt="EU" width={30} height={20} />
      <button type="button" onClick={() => setOpen(true)}>
        Show details
      </button>
      <Suspense fallback={<p>Loading details…</p>}>{open && <Details />}</Suspense>
      <small data-testid="remote">Remote webpack, React {version}</small>
    </article>
  )
}
