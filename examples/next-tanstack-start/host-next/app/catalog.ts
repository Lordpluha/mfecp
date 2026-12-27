import type { ProductCardContract } from '@poc/remote-tanstack/contract'

// No 'use client' here: the server reads these values too.
export const productCard = {
  manifest: process.env.NEXT_PUBLIC_CATALOG_MANIFEST ?? 'http://localhost:4101/mfecp/manifest.json',
  name: 'ProductCard',
}

export const turntable = {
  sku: 'A1',
  title: 'Turntable',
  price: { amount: 249, currency: 'EUR' },
} satisfies ProductCardContract['props']
