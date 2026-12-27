import { exposeReact } from '@lordpluha/mfecp-react/remote'
import type { ReviewCardContract } from './contract'
import { ReviewCard } from './ReviewCard'

export default exposeReact<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
