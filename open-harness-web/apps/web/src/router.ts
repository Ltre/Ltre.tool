import { createRouter, createWebHistory } from 'vue-router'
import { usePlatform } from './stores/platform'
export const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', redirect: '/workspace' },
  { path: '/login', component: () => import('./views/LoginView.vue') },
  { path: '/workspace', component: () => import('./views/WorkbenchView.vue'), meta: { protected: true } },
  { path: '/:pathMatch(.*)*', component: () => import('./views/NotFoundView.vue') },
] })
router.beforeEach(async to => {
  const platform = usePlatform()
  if (!platform.bootstrap) await platform.refresh()
  if (to.meta.protected && !platform.authenticated) return '/login'
  if (to.path === '/login' && platform.authenticated) return '/workspace'
})
router.afterEach(to => { document.title = (to.path === '/login' ? '登录' : '工作台') + ' · OpenHarnessWeb' })
