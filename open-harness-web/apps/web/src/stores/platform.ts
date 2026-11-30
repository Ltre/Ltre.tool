import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../api'
import { ApiRequestError, setCsrfToken } from '../../../../packages/ui/src/client'
import type { BootstrapResponse, HealthResponse, WebSession } from '../../../../packages/contracts/src/index'
export const usePlatform = defineStore('platform', () => {
  const health = ref<HealthResponse | null>(null), bootstrap = ref<BootstrapResponse | null>(null)
  const loading = ref(false), error = ref(''), sessionError = ref(''), creating = ref(false)
  const sessions = ref<WebSession[]>([]), currentSession = ref<WebSession | null>(null)
  const authenticated = computed(() => bootstrap.value?.authentication === 'authenticated')
  const user = computed(() => bootstrap.value?.user ?? null)
  let inflight: Promise<void> | null = null, generation = 0, selection = 0
  function clear() { generation++; selection++; bootstrap.value = null; sessions.value = []; currentSession.value = null; setCsrfToken(null) }
  function reportSessionError(cause: unknown) {
    if (cause instanceof ApiRequestError && cause.status === 401) clear()
    sessionError.value = cause instanceof Error ? cause.message : '会话读取失败。'
  }
  async function loadSessions() {
    const run = generation
    try { const result = await api.listSessions(); if (run === generation && authenticated.value) sessions.value = result.sessions }
    catch (cause) { if (run === generation) reportSessionError(cause) }
  }
  async function refresh() {
    if (inflight) return inflight
    loading.value = true; error.value = ''; health.value = null
    inflight = (async () => {
      try {
        const [h,b] = await Promise.all([api.health(), api.bootstrap()])
        if (h.service !== 'open-harness-web' || b.site !== 'member') throw new Error('站点状态与当前客户端不匹配。')
        if (bootstrap.value?.user?.id !== b.user?.id) { generation++; selection++; sessions.value = []; currentSession.value = null }
        health.value = h; bootstrap.value = b
        if (b.authentication === 'authenticated') await loadSessions()
      } catch (cause) { clear(); error.value = cause instanceof Error ? cause.message : '连接失败，请重试。' }
      finally { loading.value = false; inflight = null }
    })()
    return inflight
  }
  async function login(username: string, password: string) {
    generation++; selection++; sessions.value = []; currentSession.value = null; sessionError.value = ''
    const result = await api.login(username, password)
    setCsrfToken(result.csrfToken)
    await refresh()
    if (!authenticated.value) throw new Error(error.value || '登录状态确认失败，请重试。')
  }
  async function logout() { try { await api.logout(); clear() } catch (cause) { reportSessionError(cause); throw cause } }
  async function createSession() {
    if (!authenticated.value || creating.value) return null
    creating.value = true; sessionError.value = ''
    try {
      const result = await api.createSession('新会话')
      sessions.value = [result.session, ...sessions.value]; currentSession.value = result.session
      return result.session.id
    } catch (cause) { reportSessionError(cause); return null } finally { creating.value = false }
  }
  async function openSession(id: string | null) {
    const run = ++selection, authRun = generation
    currentSession.value = null; sessionError.value = ''
    if (!id) return
    try { const result = await api.getSession(id); if (run === selection && authRun === generation) currentSession.value = result.session }
    catch (cause) { if (run === selection && authRun === generation) reportSessionError(cause) }
  }
  return { health, bootstrap, loading, error, sessionError, creating, sessions, currentSession, authenticated, user, refresh, login, logout, createSession, openSession }
})
