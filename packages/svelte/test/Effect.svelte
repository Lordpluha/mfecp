<script lang="ts">
  const { onRate }: { onRate?: (stars: number) => void } = $props()
  $effect(() => onRate?.(1))
</script>
