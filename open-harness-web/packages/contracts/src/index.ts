/** Public platform contracts. Never carry OS bindings, paths, credentials or native RPC. */
export interface HealthResponse {
  status: 'ok'
  service: 'open-harness-web'
  version: string
  timestamp: string
}
export interface BootstrapResponse {
  authentication: 'not_configured'
  workbenchPreview: boolean
  native: {
    connected: false
    baselineStatus: 'PENDING_VERIFICATION'
  }
  capabilities: {
    login: false
    sessions: false
    messaging: false
    files: false
    tasks: false
    administration: false
  }
}
export interface ApiError {
  error: { code: string; message: string }
}
