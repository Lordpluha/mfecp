<!-- SSR -->
<template>
  <Shop :remote="String($route.query.remote ?? 'react')" />
</template>
