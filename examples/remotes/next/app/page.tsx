import { ReviewCard } from '../src/mfecp/ReviewCard'

/** The remote's own page uses ISR. That has no effect on hosts, which load only the exposed module. */
export const revalidate = 60

export default function Page() {
  return (
    <main>
      <h1>Reviews, running standalone</h1>
      <ReviewCard product="Turntable" />
    </main>
  )
}
