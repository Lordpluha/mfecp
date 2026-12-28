<script setup lang="ts">
import ReviewCard from './mfecp/ReviewCard.vue'
</script>

<!-- The remote is also an application of its own and uses the component without MFECP. -->
<template>
  <main>
    <h1>Reviews, running standalone</h1>
    <ReviewCard product="Turntable" />
  </main>
</template>
