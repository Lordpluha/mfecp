import { createRemoteComponent } from '@lordpluha/mfecp-svelte/host'
import { type ReviewCardContract, reviewCard } from '@poc/contract'

/** `?remote=vue` picks the implementation. */
const remote = new URLSearchParams(location.search).get('remote') ?? 'react'

export const ReviewCard = createRemoteComponent<ReviewCardContract>(reviewCard(remote))
