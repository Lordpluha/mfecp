<script setup lang="ts">
import { renderRemoteComponent } from '@lordpluha/mfecp-vue/server'
import { initialProps, reviewCard } from '@poc/contract'
import { cards } from '../cards'

const { remote } = defineProps<{ remote: string }>()
const ReviewCard = cards[remote]!
// Runs on the server only, and Nuxt hands the result to the browser.
const ssr = useState(`review-card-${remote}`, () => shallowRef<Awaited<ReturnType<typeof renderRemoteComponent>>>())
if (import.meta.server) ssr.value = await renderRemoteComponent(reviewCard(remote), initialProps)

const product = ref(initialProps.product)
const last = ref<number>()
</script>

<template>
  <main>
    <h1>Shop, server-rendered by Nuxt</h1>
    <button type="button" @click="product = 'Amplifier'">Next product</button>
    <ReviewCard :product :note="initialProps.note" :ssr @rate="last = $event.stars">
      <template #fallback><p>Loading reviews…</p></template>
      <template #errorFallback="{ error }"
        ><p role="alert">{{ error.code }}</p></template
      >
    </ReviewCard>
    <p data-testid="last">Last rating: {{ last ?? 'none' }}</p>
  </main>
</template>
