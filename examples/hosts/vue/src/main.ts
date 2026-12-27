import { createApp } from 'vue'
import App from './App.vue'
import Support from './Support.vue'

createApp(location.pathname === '/support' ? Support : App).mount('#app')
