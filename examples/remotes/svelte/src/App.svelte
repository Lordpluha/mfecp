<!-- The remote is also an application of its own and uses the component without MFECP. -->
<script lang="ts">
  import ReviewCard from './mfecp/ReviewCard.svelte'
</script>

<main>
  <h1>Reviews, running standalone</h1>
  <ReviewCard product="Turntable" />
</main>
