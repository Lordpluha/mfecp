import { exposeVue } from '@lordpluha/mfecp-vue/remote'
import type { ReviewCardContract } from '@poc/contract'
import ReviewCard from './ReviewCard.vue'

export default exposeVue<ReviewCardContract>(ReviewCard, { name: 'ReviewCard', events: { rate: true } })
