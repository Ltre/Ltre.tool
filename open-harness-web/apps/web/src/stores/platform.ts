import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../api'
import type { BootstrapResponse, HealthResponse } from '../../../../packages/contracts/src/index.js'

export const usePlatform = defineStore('platform', () => {
  const health = ref<HealthResponse | null>(null)
  const bootstrap = ref<BootstrapResponse | null>(null)
  const loading = ref(false)
  const error = ref('')
  // Non-sensitive preference; never used by the server as authentication.
  const previewAccepted = ref(sessionStorage.getItem('ohw:layout-preview') === '1')
  const canPreview = computed(() => bootstrap.value?.workbenchPreview === true)
  const previewActive = computed(() => canPreview.value && previewAccepted.value)
  let inflight: Promise<void> | null = null
  async function refresh() {
    if (inflight) return inflight
    loading.value = true
    error.value = ''
    // Drop stale availability immediately. A failed health check never looks online.
    health.value = null
    bootstrap.value = null
    inflight = (async () => {
      try {
        const [h, b] = await Promise.all([api.health(), api.bootstrap()])
        if (h.service !== 'open-harness-web' || h.status !== 'ok' || b.authentication !== 'not_configured') {
          throw new Error('服务状态与当前客户端不匹配。')
        }
        health.value = h
        bootstrap.value = b
      } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '连接失败，请重试。'
      } finally {
        loading.value = false
        inflight = null
      }
    })()
    return inflight
  }
  function enterPreview() {
    if (!canPreview.value) return false
    sessionStorage.setItem('ohw:layout-preview', '1')
    previewAccepted.value = true
    return true
  }
  function exitPreview() {
    sessionStorage.removeItem('ohw:layout-preview')
    previewAccepted.value = false
  }
  return { health, bootstrap, loading, error, canPreview, previewActive, refresh, enterPreview, exitPreview }
})
