import type { BootstrapResponse } from '../../contracts/src/index.js'
export class ApiRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message) }
}
let csrfToken: string | null = null
export const setCsrfToken = (value: string | null) => { csrfToken = value }
export async function request<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken
  }
  let response: Response
  try { response = await fetch(url, { method, headers, credentials: 'same-origin', cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) }) }
  catch { throw new Error('连接失败，请检查服务后重试。') }
  if (response.status === 204) return undefined as T
  const payload = await response.json()
  if (!response.ok) {
    if (response.status === 401 && !url.endsWith('/auth/login')) window.dispatchEvent(new Event('ohw:auth-expired'))
    throw new ApiRequestError(response.status, payload.error?.code ?? 'REQUEST_FAILED', payload.error?.message ?? '请求失败，请重试。')
  }
  return payload as T
}
export async function bootstrap() {
  const result = await request<BootstrapResponse>('/api/v1/bootstrap')
  setCsrfToken(result.csrfToken)
  return result
}
