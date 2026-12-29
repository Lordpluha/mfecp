import '@fontsource-variable/archivo/wdth.css'
import { createSession, loadRemoteComponent, preloadRemoteComponent, type Session } from '@lordpluha/mfecp-core'
import type { ReviewCardContract } from '@poc/contract'
import changes from 'virtual:changes'
import './style.css'

const REMOTES = {
  vue: 'Vue',
  react: 'React',
  svelte: 'Svelte',
  angular: 'Angular',
  next: 'Next.js',
  tanstack: 'TanStack Start',
  webpack: 'React, webpack',
  rspack: 'Vue, Rspack',
}
const HOSTS = { react: 'React', vue: 'Vue', svelte: 'Svelte', angular: 'Angular' }

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const base = new URL(import.meta.env.BASE_URL, location.href)

function radios(target: HTMLElement, name: string, options: [value: string, label: string][], selected: string, onChange: (value: string) => void) {
  for (const [value, label] of options) {
    const item = document.createElement('label')
    item.className = 'choice'
    const input = document.createElement('input')
    Object.assign(input, { type: 'radio', name, value, checked: value === selected })
    item.append(input, label)
    target.append(item)
  }
  target.addEventListener('change', (event) => onChange((event.target as HTMLInputElement).value))
}

// What `mfecp check` says about a change. The build has asked it, see `changes.ts`.

function showChange(index: string) {
  const { lines, problems } = changes[Number(index)]!
  byId('contract').replaceChildren(
    ...lines.map(({ text, kind }) => {
      const line = document.createElement(kind === 'removed' ? 'del' : kind === 'added' ? 'ins' : 'span')
      line.textContent = `${kind === 'removed' ? '-' : kind === 'added' ? '+' : ' '} ${text}\n`
      return line
    }),
  )
  byId('verdict').classList.toggle('verdict-breaks', problems.length > 0)
  byId('verdict-title').textContent = problems.length ? 'No. The pipeline stops, the live version stays.' : 'Yes. Every page keeps working.'
  byId('report').textContent = [...problems, problems.length ? `${problems.length} incompatible change(s)` : 'Compatible'].join('\n')
}
radios(byId('changes'), 'change', changes.map(({ label }, index) => [String(index), label]), '0', showChange)
showChange('0')

// The page itself is a host, on the core package alone.

const form = byId<HTMLFormElement>('host-form')
const card = byId('card')
const failure = byId('failure')
const received = byId('received')
let session: Session<ReviewCardContract> | undefined
let remote = 'vue'

function props(): ReviewCardContract['props'] {
  const data = new FormData(form)
  const note = String(data.get('note'))
  return { product: String(data.get('product')), ...(note && { note }) }
}

const reference = (name: string) => ({ manifest: new URL(`remotes/${name}/mfecp/manifest.json`, base).href, name: 'ReviewCard' })

function show() {
  session?.dispose()
  failure.hidden = true
  const target = document.createElement('div')
  card.replaceChildren(target)
  card.setAttribute('aria-busy', 'true')
  session = createSession<ReviewCardContract>({
    target,
    props: props(),
    load: () => loadRemoteComponent(reference(remote)),
    onEvent: (_event, payload) => {
      received.textContent = JSON.stringify(payload)
    },
    onReady: () => card.removeAttribute('aria-busy'),
    onError: (error) => {
      card.removeAttribute('aria-busy')
      card.replaceChildren()
      byId('failure-code').textContent = error.code
      failure.hidden = false
    },
  })
}

radios(byId('choices'), 'remote', Object.entries(REMOTES), remote, (value) => {
  remote = value
  show()
})
byId('choices').addEventListener('pointerover', (event) => {
  const input = (event.target as HTMLElement).closest('label')?.querySelector('input')
  if (input) void preloadRemoteComponent(reference(input.value))
})
form.addEventListener('input', () => session?.update(props()))
form.addEventListener('submit', (event) => event.preventDefault())
byId('retry').addEventListener('click', show)
// The example card throws while rendering a product of this name.
byId('crash').addEventListener('click', () => session?.update({ product: 'crash' }))
show()

// Every pair of the examples.

const host = byId<HTMLSelectElement>('pair-host')
const other = byId<HTMLSelectElement>('pair-remote')
const link = byId<HTMLAnchorElement>('pair-link')
host.append(...Object.entries(HOSTS).map(([value, label]) => new Option(label, value)))
other.append(...Object.entries(REMOTES).map(([value, label]) => new Option(label, value)), new Option('A remote that is down', 'offline'))

const showPair = () => {
  link.href = new URL(`hosts/${host.value}/?remote=${other.value}`, base).href
  // Not `src`, which would add each choice to the history of the page.
  byId<HTMLIFrameElement>('pair-frame').contentWindow?.location.replace(link.href)
}
host.addEventListener('change', showPair)
other.addEventListener('change', showPair)
