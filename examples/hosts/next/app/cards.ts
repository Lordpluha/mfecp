'use client'

import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import { REMOTES, type ReviewCardContract, reviewCard } from '@poc/contract'

export const cards = Object.fromEntries(
  REMOTES.map((remote) => [remote, createRemoteComponent<ReviewCardContract>(reviewCard(remote))]),
)
