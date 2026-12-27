import { exposeSvelte } from '@lordpluha/mfecp-svelte/remote'
import type { ReviewCardContract } from '@poc/contract'
import ReviewCard from './ReviewCard.svelte'

export default exposeSvelte<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
