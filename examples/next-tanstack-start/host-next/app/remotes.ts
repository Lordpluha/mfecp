'use client'

import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import type { ProductCardContract } from '@poc/remote-tanstack/contract'

const catalog = process.env.NEXT_PUBLIC_CATALOG_MANIFEST ?? 'http://localhost:4101/mfecp/manifest.json'

export const ProductCard = createRemoteComponent<ProductCardContract>({ manifest: catalog, name: 'ProductCard' })

/** Points at nothing, to show what an unreachable remote does to the page. */
export const OfflineCard = createRemoteComponent<ProductCardContract>({
  manifest: 'http://localhost:4199/mfecp/manifest.json',
  name: 'ProductCard',
})
