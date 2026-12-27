import { createRemoteComponent } from '@lordpluha/mfecp-react/host'
import type { ReviewCardContract } from '@poc/remote-vite/contract'

export const ReviewCard = createRemoteComponent<ReviewCardContract>({
  manifest: import.meta.env.VITE_REVIEWS_MANIFEST ?? 'http://localhost:4201/mfecp/manifest.json',
  name: 'ReviewCard',
})
