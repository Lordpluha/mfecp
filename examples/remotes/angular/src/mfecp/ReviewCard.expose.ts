import { exposeAngular } from '@lordpluha/mfecp-angular/remote'
import type { ReviewCardContract } from '@poc/contract'
import { ReviewCard } from './review-card'

export default exposeAngular<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
