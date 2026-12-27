'use client'

import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import type { ProductCardContract } from '@poc/remote-tanstack/contract'
import { productCard } from './catalog'

export const ProductCard = createRemoteComponent<ProductCardContract>(productCard)

/** Points at nothing, to show what an unreachable remote does to the page. */
export const OfflineCard = createRemoteComponent<ProductCardContract>({
  manifest: 'http://localhost:4199/mfecp/manifest.json',
  name: 'ProductCard',
})
