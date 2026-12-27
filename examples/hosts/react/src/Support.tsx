import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import { signIn, type SupportFormContract, supportForm } from '@poc/contract'
import '@poc/contract/theme.css'
import { useState } from 'react'

const SupportForm = createRemoteComponent<SupportFormContract>(supportForm)

/** `/support`: the host owns the session, the language and the theme, and shares them with a remote. */
export function Support() {
  const [locale, setLocale] = useState('en')
  const [session, setSession] = useState<number>()
  const [visible, setVisible] = useState(true)
  const [last, setLast] = useState<string>()

  const renew = () =>
    signIn().then(
      () => setSession((value = 0) => value + 1),
      () => setSession(undefined),
    )
  const toggleTheme = () => {
    const { dataset } = document.documentElement
    dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'
  }

  return (
    <main>
      <h1>Shop, running on React</h1>
      <button type="button" onClick={renew}>Sign in</button>{' '}
      <button type="button" onClick={() => setSession(undefined)}>Sign out</button>{' '}
      <button type="button" onClick={() => setLocale((value) => (value === 'en' ? 'uk-UA' : 'en'))}>Change language</button>{' '}
      <button type="button" onClick={toggleTheme}>Change theme</button>{' '}
      <button type="button" onClick={() => setVisible((value) => !value)}>Toggle support</button>
      <div className="panel">
        {visible && (
          <SupportForm
            locale={locale}
            session={session}
            onSent={({ id }) => setLast(id)}
            onSessionExpired={renew}
            fallback={<p>Loading support…</p>}
            errorFallback={(error, retry) => <button type="button" onClick={retry}>{error.code}</button>}
          />
        )}
      </div>
      <p data-testid="session">Session: {session ?? 'none'}</p>
      <p data-testid="last">Last message: {last ? 'sent' : 'none'}</p>
    </main>
  )
}
