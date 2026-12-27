import type { ContractProps } from '@lordpluha/mfecp-react/remote'
import { useEffect, useState, version } from 'react'
import { publicUrl } from 'virtual:mfecp-assets'
import type { ProductCardContract } from './contract'
import styles from './ProductCard.module.css'

export function ProductCard({ sku, title, price, highlighted, onAddToCart }: ContractProps<ProductCardContract>) {
  const [quantity, setQuantity] = useState(1)
  const [stock, setStock] = useState<number>()

  useEffect(() => {
    const controller = new AbortController()
    // This module's own origin is the remote's, whichever page it runs in.
    fetch(new URL(`/api/stock/${sku}`, new URL(import.meta.url).origin), { signal: controller.signal })
      .then((response) => response.json())
      .then((body: { stock: number }) => setStock(body.stock))
      .catch(() => {})
    return () => controller.abort()
  }, [sku])

  // Lets the example show failure containment.
  if (price.amount < 0) throw new Error('Negative price')

  return (
    <article className={highlighted ? `${styles.card} ${styles.highlighted}` : styles.card} data-testid="card">
      <strong>
        <img src={publicUrl('badge.svg')} alt="Verified" width={16} height={16} /> {title}
      </strong>
      <span data-testid="price">
        {price.amount} {price.currency}
      </span>
      <span data-testid="stock">{stock === undefined ? 'Checking stock…' : `${stock} in stock`}</span>
      <div>
        <button type="button" onClick={() => setQuantity((value) => value + 1)}>
          Quantity: {quantity}
        </button>{' '}
        <button type="button" onClick={() => onAddToCart?.({ sku, quantity })}>
          Add to cart
        </button>
      </div>
      <small data-testid="remote-react">Remote React {version}</small>
    </article>
  )
}
