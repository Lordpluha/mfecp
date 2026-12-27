import { exposeReact } from '@lordpluha/mfecp-react/remote'
import type { SupportFormContract } from '@poc/contract'
import { SupportForm } from './SupportForm'

export default exposeReact<SupportFormContract>(SupportForm, {
  name: 'SupportForm',
  events: { sent: true, sessionExpired: true },
})
