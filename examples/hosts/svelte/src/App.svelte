<script lang="ts">
  import { ReviewCard } from './remotes'

  let product = $state('Turntable')
  let note = $state(true)
  let visible = $state(true)
  let last = $state<number>()
</script>

<main>
  <h1>Shop, running on Svelte</h1>
  <button type="button" onclick={() => (product = 'Amplifier')}>Next product</button>
  <button type="button" onclick={() => (note = !note)}>Toggle note</button>
  <button type="button" onclick={() => (visible = !visible)}>Toggle card</button>
  <button type="button" onclick={() => (product = 'crash')}>Break the remote</button>
  {#if visible}
    <ReviewCard {product} {...note ? { note: 'Sale' } : {}} onRate={({ stars }) => (last = stars)}>
      {#snippet fallback()}
        <p>Loading reviews…</p>
      {/snippet}
      {#snippet errorFallback(error, retry)}
        <p role="alert">
          {error.code}
          <button
            type="button"
            onclick={() => {
              product = 'Speaker'
              retry()
            }}>Retry</button
          >
        </p>
      {/snippet}
    </ReviewCard>
  {/if}
  <p data-testid="last">Last rating: {last ?? 'none'}</p>
</main>
