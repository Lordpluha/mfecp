<script setup lang="ts">
import { ref } from 'vue'
import { ReviewCard } from './remotes'

const product = ref('Turntable')
const note = ref(true)
const visible = ref(true)
const last = ref<number>()

function recover(retry: () => void) {
  product.value = 'Speaker'
  retry()
}
</script>

<template>
  <main>
    <h1>Shop, running on Vue</h1>
    <button type="button" @click="product = 'Amplifier'">Next product</button>
    <button type="button" @click="note = !note">Toggle note</button>
    <button type="button" @click="visible = !visible">Toggle card</button>
    <button type="button" @click="product = 'crash'">Break the remote</button>
    <ReviewCard v-if="visible" :product v-bind="note ? { note: 'Sale' } : {}" @rate="last = $event.stars">
      <template #fallback><p>Loading reviews…</p></template>
      <template #errorFallback="{ error, retry }">
        <p role="alert">
          {{ error.code }}
          <button type="button" @click="recover(retry)">Retry</button>
        </p>
      </template>
    </ReviewCard>
    <p data-testid="last">Last rating: {{ last ?? 'none' }}</p>
  </main>
</template>
