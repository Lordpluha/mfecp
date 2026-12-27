<script setup lang="ts">
import { createRemoteComponent } from '@lordpluha/mfecp-vue/host'
import { signIn, type SupportFormContract, supportForm } from '@poc/contract'
import '@poc/contract/theme.css'
import { ref } from 'vue'

/** `/support`: the host owns the session, the language and the theme, and shares them with a remote. */
const SupportForm = createRemoteComponent<SupportFormContract>(supportForm)

const locale = ref('en')
const session = ref<number>()
const visible = ref(true)
const last = ref<string>()

async function renew() {
  try {
    await signIn()
    session.value = (session.value ?? 0) + 1
  } catch {
    session.value = undefined
  }
}
function toggleTheme() {
  const { dataset } = document.documentElement
  dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <main>
    <h1>Shop, running on Vue</h1>
    <button type="button" @click="renew">Sign in</button>
    <button type="button" @click="session = undefined">Sign out</button>
    <button type="button" @click="locale = locale === 'en' ? 'uk-UA' : 'en'">Change language</button>
    <button type="button" @click="toggleTheme">Change theme</button>
    <button type="button" @click="visible = !visible">Toggle support</button>
    <div class="panel">
      <SupportForm v-if="visible" :locale :session @sent="last = $event.id" @session-expired="renew">
        <template #fallback><p>Loading support…</p></template>
        <template #errorFallback="{ error, retry }"><button type="button" @click="retry">{{ error.code }}</button></template>
      </SupportForm>
    </div>
    <p data-testid="session">Session: {{ session ?? 'none' }}</p>
    <p data-testid="last">Last message: {{ last ? 'sent' : 'none' }}</p>
  </main>
</template>
