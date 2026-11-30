import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { installTheme } from '../../../packages/ui/src/setup'
import { bootstrap } from '../../../packages/ui/src/client'
import 'primeicons/primeicons.css'
import '../../../packages/ui/src/styles.css'
import App from './App.vue'
import LoginView from './LoginView.vue'
import SetupView from './SetupView.vue'

export const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', redirect: '/setup' },
  { path: '/login', component: LoginView },
  { path: '/setup', component: SetupView, meta: { protected: true } },
  { path: '/:pathMatch(.*)*', component: () => import('./NotFoundView.vue') },
] })
router.beforeEach(async to => {
  if (!to.meta.protected) return
  try { const state = await bootstrap(); if (state.site !== 'admin' || state.authentication !== 'authenticated') return '/login' }
  catch { return '/login' }
})
const app = createApp(App)
window.addEventListener('ohw:auth-expired', () => { void router.replace('/login') })
app.use(createPinia()); installTheme(app); app.use(router); app.mount('#app')
