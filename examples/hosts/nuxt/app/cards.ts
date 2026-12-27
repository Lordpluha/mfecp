import { createRemoteComponent } from '@lordpluha/mfecp-vue/host'
import { REMOTES, type ReviewCardContract, reviewCard } from '@poc/contract'

export const cards = Object.fromEntries(
  REMOTES.map((remote) => [remote, createRemoteComponent<ReviewCardContract>(reviewCard(remote))]),
)
