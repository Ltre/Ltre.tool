import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { installTheme } from '../../../packages/ui/src/setup'
import 'primeicons/primeicons.css'
import '../../../packages/ui/src/styles.css'
import App from './App.vue'
import { router } from './router'
const app = createApp(App)
app.use(createPinia()); installTheme(app); app.use(router)
window.addEventListener('ohw:auth-expired', () => { void router.replace('/login') })
app.mount('#app')
