<script lang="ts">
  import type { ContractProps } from '@lordpluha/mfecp-svelte/remote'
  import type { ReviewCardContract } from '@poc/contract'
  import { publicUrl } from 'virtual:mfecp-assets'
  import star from './star.svg?no-inline'

  const { product, note, onRate }: ContractProps<ReviewCardContract> = $props()

  let stars = $state(0)
  let details = $state<Promise<typeof import('./Details.svelte')>>()

  function rate(value: number) {
    stars = value
    onRate?.({ stars: value })
  }

  // Lets the example show failure containment.
  const title = $derived.by(() => {
    if (product === 'crash') throw new Error('Cannot render this product')
    return `Rate ${product}`
  })
</script>

<article class="card" data-testid="card">
  <strong data-testid="product">{title}</strong>
  <em data-testid="note">{note ?? 'No note'}</em>
  <div>
    {#each [1, 2, 3, 4, 5] as value (value)}
      <button
        type="button"
        class="star"
        aria-label={`${value} stars`}
        aria-pressed={value <= stars}
        onclick={() => rate(value)}
      >
        <img src={star} alt="" width="20" height="20" />
      </button>
    {/each}
  </div>
  <span class="stamp" data-testid="stamp"></span>
  <img src={publicUrl('flags/eu.svg')} alt="EU" width="30" height="20" />
  <button type="button" onclick={() => (details = import('./Details.svelte'))}>Show details</button>
  {#await details then module}
    {#if module}
      <module.default />
    {/if}
  {/await}
  <small data-testid="remote">Remote Svelte</small>
</article>

<style>
  .card {
    display: grid;
    gap: 0.5rem;
    max-width: 20rem;
    margin-block: 1rem;
    padding: 1rem;
    border: 2px solid rgb(203 213 225);
    border-radius: 0.75rem;
    background-image: url('./paper.svg?no-inline');
    font-family: system-ui, sans-serif;
  }

  .star {
    border: 0;
    background: none;
    opacity: 0.3;
  }

  .star[aria-pressed='true'] {
    opacity: 1;
  }

  .stamp {
    width: 32px;
    height: 32px;
    background-image: url('/stamp.svg');
  }
</style>
