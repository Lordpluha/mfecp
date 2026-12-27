/** Public contract of ReviewCard. Hosts import only this file, and only its types. */
export interface ReviewCardContract {
  props: { product: string }
  events: { rate: { stars: number } }
}
