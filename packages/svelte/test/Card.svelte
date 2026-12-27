<script lang="ts">
  import type { ContractProps } from '@lordpluha/mfecp-core'
  import type { CardContract } from '@poc/testing'

  const { text, onRate }: ContractProps<CardContract> = $props()
  const id = $props.id()
  const shown = $derived.by(() => {
    if (text === 'bad render') throw new Error('bad render')
    return text
  })
  const click = () => {
    if (text === 'bad click') throw new Error('bad click')
    onRate?.(5)
  }
</script>

<button title={id} onclick={click}>{shown}</button>
