<script lang="ts">
  import Shop from '#lib/Shop.svelte'
  import type { PageProps } from './$types'

  const { data }: PageProps = $props()
</script>

<Shop {...data} />
