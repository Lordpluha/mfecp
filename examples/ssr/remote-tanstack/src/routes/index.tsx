import { createFileRoute } from '@tanstack/react-router'
import { ReviewCard } from '../mfecp/ReviewCard'

export const Route = createFileRoute('/')({ component: Home })

/** The remote uses the same component natively, with SSR and without MFECP. */
function Home() {
  return (
    <main>
      <h1>Reviews, running standalone</h1>
      <ReviewCard product="Turntable" />
    </main>
  )
}
