import { provideHttpClient, withFetch } from '@angular/common/http'
import { exposeAngular } from '@lordpluha/mfecp-angular/remote'
import type { QuestionsContract } from '@poc/contract'
import { Questions } from './questions'

export default exposeAngular<QuestionsContract>(Questions, {
  name: 'Questions',
  events: { ask: true },
  providers: [provideHttpClient(withFetch())],
})
