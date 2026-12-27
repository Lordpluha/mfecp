<!-- SSG: `nitro.prerender` in nuxt.config.ts lists these pages. -->
<template>
  <Shop :remote="String($route.params.remote)" />
</template>
