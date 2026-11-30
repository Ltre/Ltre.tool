/** Public DTOs only: no credentials, OS identity, paths or native RPC. */
export type Site = 'member' | 'admin'
export interface HealthResponse { status: 'ok'; service: 'open-harness-web'; version: string; timestamp: string }
export interface WebUser { id: string; username: string; role: 'member' | 'admin' }
export interface BootstrapResponse {
  site: Site
  authentication: 'setup_required' | 'anonymous' | 'authenticated'
  user: WebUser | null
  csrfToken: string | null
  native: { connected: false; baselineStatus: 'PENDING_VERIFICATION' }
  capabilities: { login: boolean; sessions: boolean; messaging: false; files: false; tasks: false; administration: boolean }
}
export interface WebSession {
  id: string; title: string; status: 'pending_native'; harness: 'codex'
  nativeThreadId: null; createdAt: string; updatedAt: string
}
export interface AdminSettings { clientName: string; revision: number; locked: boolean }
export interface ApiError { error: { code: string; message: string } }
export type TaskState = 'queued' | 'running' | 'waiting_approval' | 'completed' | 'failed' | 'cancelled' | 'blocked'
export interface ConversationEvent {
  schemaVersion: 1; eventId: string; sessionId: string; seq: number
  taskId: string | null; type: string; payload: Record<string, unknown>
}
