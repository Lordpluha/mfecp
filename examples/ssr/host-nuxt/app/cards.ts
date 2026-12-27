import { createRemoteComponent } from '@lordpluha/mfecp-vue/host'
import type { ReviewCardContract } from '@poc/contract'
import { REMOTES, reviewCard } from './remotes'

export const cards = Object.fromEntries(
  REMOTES.map((remote) => [remote, createRemoteComponent<ReviewCardContract>(reviewCard(remote))]),
)
