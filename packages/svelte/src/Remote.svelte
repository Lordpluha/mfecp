<!-- @component Implementation of `createRemoteComponent`. -->
<script lang="ts">
  import {
    type AnyProps,
    type Contract,
    createSession,
    handlerName,
    type LoadOptions,
    loadRemoteComponent,
    type MfecpError,
    type RemoteReference,
    type Session,
    shallowEqual,
    splitProps,
  } from '@lordpluha/mfecp-core'
  import type { Snippet } from 'svelte'

  interface Props {
    reference: RemoteReference
    options: LoadOptions
    /** Everything the user passed. A live object: reading it is reactive. */
    all: AnyProps
  }

  const SNIPPETS = { fallback: true, errorFallback: true }

  type Status = { state: 'loading' | 'ready' } | { state: 'failed'; error: MfecpError }

  const { reference, options, all }: Props = $props()

  const fallback = $derived(all.fallback as Snippet | undefined)
  const errorFallback = $derived(all.errorFallback as Snippet<[MfecpError, () => void]> | undefined)
  const input = $derived.by(() => {
    // The compiler adds keys of its own, such as `$$slots`.
    const own = Object.entries(all).filter(([key]) => !key.startsWith('$$') && !(key in SNIPPETS))
    return splitProps(Object.fromEntries(own))
  })

  let host: HTMLElement
  let status = $state.raw<Status>({ state: 'loading' })
  let attempt = $state(0)
  let session: Session<Contract> | undefined
  let sent: AnyProps = {}

  // Runs before the mount effect below, so the first mount already gets the current props.
  $effect(() => {
    const { props } = input
    const changed = !shallowEqual(sent, props)
    sent = props
    if (changed) session?.update(props)
  })

  $effect(() => {
    attempt
    const target = document.createElement('div')
    host.append(target)
    const current = createSession<Contract>({
      target,
      props: sent,
      load: () => loadRemoteComponent(reference, options),
      timeoutMs: options.timeoutMs,
      onReady: () => {
        status = { state: 'ready' }
      },
      onError: (error) => {
        status = { state: 'failed', error }
      },
      onEvent: (event, payload) => {
        const handler = input.handlers[handlerName(event)]
        if (typeof handler === 'function') handler(payload)
      },
    })
    session = current
    return () => {
      session = undefined
      current.dispose()
      target.remove()
    }
  })

  function retry() {
    status = { state: 'loading' }
    attempt += 1
  }
</script>

{#if status.state === 'loading'}
  {@render fallback?.()}
{:else if status.state === 'failed'}
  {@render errorFallback?.(status.error, retry)}
{/if}
<div bind:this={host} data-mfecp={reference.name} hidden={status.state !== 'ready'}></div>
