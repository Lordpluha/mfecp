import type { ContractProps } from '@lordpluha/mfecp-react/remote'
import type { SupportFormContract } from '@poc/contract'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { messagesFor } from './messages'
import styles from './SupportForm.module.css'

/** Absolute, because a relative URL would go to the host. */
const API = 'http://localhost:4262'

type Status = 'idle' | 'required' | 'sending' | 'renewing' | 'sent' | 'failed'

export function SupportForm({ locale, session, onSent, onSessionExpired }: ContractProps<SupportFormContract>) {
  const { lang, t } = messagesFor(locale)
  const id = useId()
  const [text, setText] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const request = useRef<AbortController>(undefined)
  const busy = status === 'sending' || status === 'renewing'

  async function send(renewed: boolean) {
    const controller = new AbortController()
    request.current = controller
    setStatus('sending')
    try {
      const response = await fetch(`${API}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, locale }),
        signal: controller.signal,
      })
      if (response.status === 401 && !renewed) {
        // Only the host can sign the user in. It answers with another `session`.
        setStatus('renewing')
        onSessionExpired?.(null)
        return
      }
      if (!response.ok) throw new Error(`The API answered ${response.status}`)
      const message: { id: string } = await response.json()
      setText('')
      setStatus('sent')
      onSent?.(message)
    } catch {
      if (!controller.signal.aborted) setStatus('failed')
    }
  }

  useEffect(() => {
    // Once per message: with a session that never works, this would go on forever.
    if (status === 'renewing') session === undefined ? setStatus('idle') : void send(true)
  }, [session])

  // The host can remove the component at any time.
  useEffect(() => () => request.current?.abort(), [])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (text.trim()) return void send(false)
    setStatus('required')
    field.current?.focus()
  }

  return (
    <div className={styles.support} lang={lang}>
      <button ref={trigger} type="button" className={styles.primary} onClick={() => dialog.current?.showModal()}>
        {t.open}
      </button>
      {/* Stays inside the target, where the host's custom properties reach it. The browser shows it above
          the whole page, keeps the focus inside and closes it with Escape. */}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={`${id}title`}
        // Safari does not focus a clicked button, and then has nothing to return to.
        onClose={() => trigger.current?.focus()}
      >
        <h2 id={`${id}title`}>{t.title}</h2>
        {session === undefined ? (
          <p>{t.signedOut}</p>
        ) : (
          <form noValidate onSubmit={submit}>
            <label htmlFor={`${id}text`}>{t.message}</label>
            <textarea
              ref={field}
              id={`${id}text`}
              rows={4}
              value={text}
              readOnly={busy}
              required
              aria-invalid={status === 'required'}
              aria-describedby={`${id}status`}
              onChange={(event) => {
                setText(event.target.value)
                setStatus('idle')
              }}
            />
            <button type="submit" className={styles.primary} aria-disabled={busy}>
              {t.send}
            </button>
          </form>
        )}
        <p role="status" id={`${id}status`}>
          {status === 'idle' ? '' : t[status === 'renewing' ? 'sending' : status]}
        </p>
        <button type="button" onClick={() => dialog.current?.close()}>
          {t.close}
        </button>
      </dialog>
    </div>
  )
}
