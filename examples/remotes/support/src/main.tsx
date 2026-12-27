import { createRoot } from 'react-dom/client'
import { SupportForm } from './mfecp/SupportForm'

/** Signed out, because this page has no login. */
createRoot(document.getElementById('root')!).render(
  <main>
    <h1>Support, running standalone</h1>
    <SupportForm locale="en" />
  </main>,
)
