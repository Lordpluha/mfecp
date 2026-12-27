/** One contract. Every remote in this example implements it, and every host consumes it. */
export interface ReviewCardContract {
  props: {
    product: string
    note?: string
  }
  events: {
    rate: { stars: number }
  }
}
