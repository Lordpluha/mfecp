import { createRoot } from 'react-dom/client'
import { ReviewCard } from './mfecp/ReviewCard'

/** The remote is also an application of its own and uses the component without MFECP. */
createRoot(document.getElementById('root')!).render(
  <main>
    <h1>Reviews, running standalone</h1>
    <ReviewCard product="Turntable" />
  </main>,
)
