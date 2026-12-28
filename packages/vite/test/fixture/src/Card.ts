import type { RemoteComponent } from '@lordpluha/mfecp-core'
import { publicUrl } from 'virtual:mfecp-assets'
import './card.css'
// @ts-expect-error: this package has no types of React.
import { version } from 'react'
import { shared } from './shared.js'
import star from './star.svg'

interface Card {
  props: { text: string }
  events: { rate: number }
}

declare const __MFECP_HYDRATE__: boolean

const card: RemoteComponent<Card> = {
  protocol: '0.1',
  meta: { name: 'Card', events: ['rate'] },
  mount(target, { props }) {
    const show = ({ text }: { text: string }) => {
      target.textContent = JSON.stringify({ text, version, shared, star, flag: publicUrl('/flag.svg'), hydrate: __MFECP_HYDRATE__ })
    }
    show(props)
    void import('./lazy.js')
    return { update: show, unmount() {} }
  },
  // The same module serves as the server build here.
  render: ({ text }: Card['props']) => JSON.stringify({ text, version, star, flag: publicUrl('flag.svg') }),
} as RemoteComponent<Card>
export default card
