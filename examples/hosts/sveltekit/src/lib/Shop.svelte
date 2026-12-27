<script lang="ts">
  import type { ServerRendered } from '@lordpluha/mfecp-svelte/host'
  import { initialProps } from '@poc/contract'
  import { cards } from './cards'

  const { remote, ssr }: { remote: string; ssr?: ServerRendered } = $props()
  const ReviewCard = $derived(cards[remote]!)

  let product = $state(initialProps.product)
  let last = $state<number>()
</script>

<main>
  <h1>Shop, server-rendered by SvelteKit</h1>
  <button type="button" onclick={() => (product = 'Amplifier')}>Next product</button>
  <ReviewCard {product} note={initialProps.note} onRate={({ stars }) => (last = stars)} {ssr}>
    {#snippet fallback()}<p>Loading reviews…</p>{/snippet}
    {#snippet errorFallback(error)}<p role="alert">{error.code}</p>{/snippet}
  </ReviewCard>
  <p data-testid="last">Last rating: {last ?? 'none'}</p>
</main>
