# Session, language, theme and dialogs

A real component needs more than its own data: who is signed in, which language, which colours. MFECP has no channel
for this, on purpose: a hidden context would be a second contract that nobody checks. Use what is already there:

| What | How it crosses the boundary |
| --- | --- |
| Theme | CSS custom properties of the host. They are inherited |
| Language | A `locale` prop |
| Session | A cookie, plus a prop and an event for its renewal |

The code below is a shortened version of [`examples/remotes/support`](../../examples/remotes/support), a form in a dialog
with its own API. Its tests run in Chromium, Firefox and WebKit, in a React and a Vue host. To see it, run
`pnpm examples:csr` and open http://localhost:4200/support or http://localhost:4210/support.

```ts
export interface SupportFormContract {
  props: {
    /** BCP 47, such as `uk-UA`. */
    locale: string
    /** Missing while the user is signed out. The host raises it whenever it has renewed the session. */
    session?: number
  }
  events: {
    sent: { id: string }
    /** The host renews the session and raises `session`, or removes it if it cannot. */
    sessionExpired: null
  }
}
```

## Session

**The remote never signs the user in. It says that the session has expired, and the host answers with a prop.** Functions
such as `fetchWithRefresh` do not belong in a contract: `mfecp check` cannot compare them, and the remote would depend on
code of the host.

1. The API of the remote answers `401`.
2. The remote emits `sessionExpired` and keeps the user's input.
3. The host renews the session as it always does, and raises `session`. If it cannot, it removes `session`.
4. The remote sends the request again, **once**. With a session that never works it would go on forever.

```tsx
// Remote
const response = await fetch(`${API}/messages`, { method: 'POST', credentials: 'include', headers, body, signal })
if (response.status === 401 && !renewed) {
  setStatus('renewing')
  onSessionExpired?.(null)
  return
}

useEffect(() => {
  if (status === 'renewing') session === undefined ? setStatus('idle') : void send(true)
}, [session])
```

```tsx
// Host
const renew = () => signIn().then(() => setSession((value = 0) => value + 1), () => setSession(undefined))

<SupportForm locale={locale} session={session} onSessionExpired={renew} />
```

The number is not a secret and proves nothing. It only says that something has changed. The API decides who the user is.

### Which domain

| The API of the remote is on | Works with |
| --- | --- |
| Another subdomain of the same site, `support.example.com` for `www.example.com` | A cookie with `HttpOnly; Secure; SameSite=Lax; Domain=example.com` |
| Another site | A short-lived token as a prop instead of the cookie. Browsers increasingly block third-party cookies |

- `Domain` sends the cookie to **every** subdomain, so all of them must be trustworthy.
- With a token, `session` becomes `token?: string` and the four steps stay the same. Make the token valid for this one
  API and for minutes, because every script on the page can read it.
- The example runs the cookie variant between ports of `localhost`, which count as one site. Real subdomains and the
  token variant have not been tested here.

The API needs its own CORS rules, with a list of hosts instead of `*`. It should also refuse a `POST` from an unknown
`Origin`, which stops forged requests: [Data APIs of the remote](cors.md#data-apis-of-the-remote) and
[`api.ts`](../../examples/remotes/support/api.ts).

## Language

The host passes the language, the remote brings its own texts. So a new text needs no release of the host.

- Say in the contract what the string is. BCP 47 is what `Intl` and the `lang` attribute expect.
- **The host may offer more languages than the remote.** Fall back from `uk-UA` to `uk`, then to a default.
- Set `lang` on the root element of the remote to the language it really shows, which may differ from the page.
- Changing `locale` is an ordinary update: the text in a half-filled form stays.

## Theme

The remote is part of the page, without shadow DOM, so it inherits custom properties and `color-scheme`. A theme
switch in the host needs no prop and no event.

```css
/* Remote. The fallback is for hosts that do not set the property. */
.dialog {
  background: var(--shop-surface, white);
  color: var(--shop-text, black);
}
```

- **The names are part of the contract**, but no tool checks them. Write them down, keep them few, give them a prefix and
  do not rename them.
- Portals to `document.body` leave the remote's element, and with it every property that is set below `:root`.
- **Avoid `light-dark()` in a remote built with Vite.** With the default `build.cssTarget` it is compiled to variables
  (`--lightningcss-light`) that exist only where the same build has set `color-scheme`. In the host they are missing,
  and the colour is lost.
- Pass the theme as a prop only if a script has to know it, for example to draw on a canvas.

## Dialogs and focus

Use `<dialog>` and `showModal()`. The browser puts it above the whole page, so `overflow: hidden`, `transform` and
`z-index` of the host do not matter, and no portal is needed. It keeps the focus inside and closes with Escape.

- Return the focus to the button yourself in `onClose`: Safari does not focus a clicked button.
- Generate ids, for example with `useId`. Two instances of a remote may be on one page. The adapters give every mount
  its own prefix in React.
- The host can remove the remote at any moment. An open dialog goes with its element, but abort running requests in the
  cleanup, as in the example.

The example does not cover non-modal popovers, toasts across several remotes, or two dialogs at once.
