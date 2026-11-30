import { bootstrap, request } from '../../../packages/ui/src/client'
import type { HealthResponse, WebSession, WebUser } from '../../../packages/contracts/src/index'
export const api = {
  health: () => request<HealthResponse>('/health'),
  bootstrap,
  login: (username: string, password: string) => request<{ user: WebUser; csrfToken: string }>('/api/v1/auth/login', 'POST', { username, password }),
  logout: () => request<void>('/api/v1/auth/logout', 'POST', {}),
  listSessions: () => request<{ sessions: WebSession[] }>('/api/v1/sessions'),
  createSession: (title: string) => request<{ session: WebSession }>('/api/v1/sessions', 'POST', { title }),
  getSession: (id: string) => request<{ session: WebSession }>('/api/v1/sessions/' + encodeURIComponent(id)),
}
