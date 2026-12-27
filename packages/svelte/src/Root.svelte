<!-- @component Root of an exposed component. Holds the current props and contains errors. -->
<script lang="ts">
  import type { AnyProps } from '@lordpluha/mfecp-core'
  import type { Component } from 'svelte'

  interface Props {
    component: Component<any>
    initial: AnyProps
    handlers: AnyProps
    onError: (error: unknown) => void
    /** Hands the setter to the adapter, which lives outside of Svelte. */
    connect: (update: (props: AnyProps) => void) => void
  }

  const { component: Exposed, initial, handlers, onError, connect }: Props = $props()

  // svelte-ignore state_referenced_locally
  let current = $state.raw(initial)
  // svelte-ignore state_referenced_locally
  connect((next) => {
    current = next
  })
</script>

<svelte:boundary onerror={onError}>
  <Exposed {...current} {...handlers} />
</svelte:boundary>
