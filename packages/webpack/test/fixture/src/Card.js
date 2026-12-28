import { publicUrl } from '../../../src/assets.ts'
import './card.css'
import { version } from 'react'
import star from './star.svg'

const describe = ({ text }) => JSON.stringify({ text, version, star, flag: publicUrl('/flag.svg'), hydrate: __MFECP_HYDRATE__ })

export default {
  protocol: '0.1',
  meta: { name: 'Card', events: [] },
  async mount(target, { props }) {
    target.textContent = describe(props)
    target.title = (await import('./lazy.js')).default
    return { update() {}, unmount() {} }
  },
  render: describe,
}
