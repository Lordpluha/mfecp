import { createRemoteComponent } from '@lordpluha/mfecp-angular/host'
import { type ReviewCardContract, reviewCard as reference } from '@poc/contract'

/** `?remote=vue` picks the implementation. */
const remote = new URLSearchParams(location.search).get('remote') ?? 'react'

export const reviewCard = createRemoteComponent<ReviewCardContract>(reference(remote))
