import { expose } from './expose.js'

enum Size {
  Small = 's',
  Large = 'l',
}
interface Comment {
  text: string
  replies: Comment[]
}
type Tree = { children: readonly Tree[] } | null

export default expose<{
  props: {
    /** Shown as the title. */
    product: string
    note?: string
    size: Size
    dense: boolean
    state?: 'new' | 'used' | null
    price: number | string
    'data-id': string & { __brand: 'id' }
    tags: readonly string[]
    points: Array<{ x: number; y?: number }>
    range: [from: number, to?: number, ...rest: string[]]
    labels: Record<string, 'a' | 'b'>
    comments: Comment[]
    tree: Tree
    extra: { a: 1 } & { b: 2n }
  }
  events: {
    /**
     * Sent on click.
     * Once.
     */
    rate: { stars: number }
    close: void
  }
}>()
