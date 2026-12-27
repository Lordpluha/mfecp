/** Public contract of ProductCard. Hosts import only this file, and only its types. */
export interface ProductCardContract {
  props: {
    sku: string
    title: string
    price: { amount: number; currency: 'EUR' | 'USD' }
    highlighted?: boolean
  }
  events: {
    addToCart: { sku: string; quantity: number }
  }
}
