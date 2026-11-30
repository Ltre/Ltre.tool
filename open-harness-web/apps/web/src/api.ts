import type { BootstrapResponse, HealthResponse } from '../../../packages/contracts/src/index.js'

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw new Error('服务状态读取失败，请稍后重试。')
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object') throw new Error('服务返回了无效状态。')
  return payload as T
}
export const api = {
  health: () => getJson<HealthResponse>('/health'),
  bootstrap: () => getJson<BootstrapResponse>('/api/v1/bootstrap'),
}
