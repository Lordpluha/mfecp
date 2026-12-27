<script lang="ts">
  import { cards } from '#lib/cards'
  import { initialProps } from '#lib/remotes'
  import type { PageProps } from './$types'

  const { data }: PageProps = $props()
  const ReviewCard = $derived(cards[data.remote]!)

  let product = $state(initialProps.product)
  let last = $state<number>()
</script>

<main>
  <h1>Shop, server-rendered by SvelteKit</h1>
  <button type="button" onclick={() => (product = 'Amplifier')}>Next product</button>
  <ReviewCard {product} note={initialProps.note} onRate={({ stars }) => (last = stars)} ssr={data.ssr}>
    {#snippet fallback()}<p>Loading reviews…</p>{/snippet}
    {#snippet errorFallback(error)}<p role="alert">{error.code}</p>{/snippet}
  </ReviewCard>
  <p data-testid="last">Last rating: {last ?? 'none'}</p>
</main>
