<!-- ISR: `routeRules` in nuxt.config.ts caches these pages and renders them again in the background. -->
<template>
  <Shop :remote="String($route.params.remote)" />
</template>
