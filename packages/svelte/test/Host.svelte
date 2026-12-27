<script lang="ts">
  import type { HostInput } from '@poc/testing'
  import type { Component } from 'svelte'

  const { Remote, start, connect }: { Remote: Component<any>; start: HostInput; connect?: (set: (input: HostInput) => void) => void } = $props()
  // svelte-ignore state_referenced_locally
  let input = $state.raw(start)
  // svelte-ignore state_referenced_locally
  connect?.((next) => {
    input = next
  })
</script>

{#snippet loading()}<i>loading</i>{/snippet}
{#snippet failed(error: { code: string }, retry: () => void)}<button onclick={retry}>{error.code}</button>{/snippet}

<Remote {...input.all} ssr={input.ssr} {...input.slots ? { fallback: loading, errorFallback: failed } : {}} />
