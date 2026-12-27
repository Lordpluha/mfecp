import { exposeReact } from '@lordpluha/mfecp-react/remote'
import type { ProductCardContract } from './contract'
import { ProductCard } from './ProductCard'

export default exposeReact<ProductCardContract>(ProductCard, { name: 'ProductCard', events: { addToCart: true } })
