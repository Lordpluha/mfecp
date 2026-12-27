import styles from './Details.module.css'

/** Loaded on demand, to cover lazy chunks and their CSS across origins. */
export default function Details() {
  return (
    <p className={styles.details} data-testid="details">
      Average 4.6 of 5
    </p>
  )
}
