<!-- @component Implementation of `createRemoteComponent`. -->
<script lang="ts">
  import {
    type AnyProps,
    type Contract,
    createSession,
    createTarget,
    handlerName,
    type LoadOptions,
    loadRemoteComponent,
    type MfecpError,
    type RemoteReference,
    type ServerRendered,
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

  const OWN = ['ssr', 'fallback', 'errorFallback']

  type Status = { state: 'loading' | 'ready' } | { state: 'failed'; error: MfecpError }

  const { reference, options, all }: Props = $props()

  const fallback = $derived(all.fallback as Snippet | undefined)
  const errorFallback = $derived(all.errorFallback as Snippet<[MfecpError, () => void]> | undefined)
  const input = $derived.by(() => {
    // The compiler adds keys of its own, such as `$$slots`.
    const passed = Object.entries(all).filter(([key]) => !key.startsWith('$$') && !OWN.includes(key))
    return splitProps(Object.fromEntries(passed))
  })

  let host: HTMLElement
  // svelte-ignore state_referenced_locally
  const rendered = all.ssr as ServerRendered | undefined
  let pending = rendered
  let status = $state.raw<Status>({ state: rendered ? 'ready' : 'loading' })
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
    const ssr = pending
    pending = undefined
    const target = createTarget(host, ssr)
    const current = createSession<Contract>({
      target,
      reference,
      props: sent,
      ssr,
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
<div bind:this={host} data-mfecp={reference.name} hidden={status.state !== 'ready'}>
  {#if rendered}{@html rendered.markup}{/if}
</div>
