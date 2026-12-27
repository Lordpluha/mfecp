<script setup lang="ts">
import type { ReviewCardContract } from '@poc/contract'
import { defineAsyncComponent, ref, version } from 'vue'
import { publicUrl } from 'virtual:mfecp-assets'
import star from './star.svg?no-inline'

const props = defineProps<{ product: string; note?: string }>()
const emit = defineEmits<{ rate: [payload: ReviewCardContract['events']['rate']] }>()

const Details = defineAsyncComponent(() => import('./Details.vue'))
const stars = ref(0)
const open = ref(false)

function rate(value: number) {
  stars.value = value
  emit('rate', { stars: value })
}

// Lets the example show failure containment.
function title() {
  if (props.product === 'crash') throw new Error('Cannot render this product')
  return `Rate ${props.product}`
}
</script>

<template>
  <article class="card" data-testid="card">
    <strong data-testid="product">{{ title() }}</strong>
    <em data-testid="note">{{ note ?? 'No note' }}</em>
    <div>
      <button
        v-for="value in 5"
        :key="value"
        type="button"
        class="star"
        :aria-label="`${value} stars`"
        :aria-pressed="value <= stars"
        @click="rate(value)"
      >
        <img :src="star" alt="" width="20" height="20" />
      </button>
    </div>
    <span class="stamp" data-testid="stamp" />
    <img :src="publicUrl('flags/eu.svg')" alt="EU" width="30" height="20" />
    <button type="button" @click="open = true">Show details</button>
    <Details v-if="open" />
    <small data-testid="remote">Remote Vue {{ version }}</small>
  </article>
</template>

<style scoped>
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
