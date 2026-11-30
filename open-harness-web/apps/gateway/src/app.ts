import Fastify from 'fastify'
import staticFiles from '@fastify/static'
import type { BootstrapResponse, HealthResponse } from '../../../packages/contracts/src/index.js'

export interface AppOptions {
  mode?: 'development' | 'test' | 'production'
  preview?: boolean
  webRoot?: string
  logger?: boolean
}

/** No authentication provider or native transport exists in R01. Fail closed. */
export async function buildApp(options: AppOptions = {}) {
  const mode = options.mode ?? 'production'
  if (mode === 'production' && options.preview) {
    throw new Error('Workbench preview is forbidden in production')
  }
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 16_384 })
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Referrer-Policy', 'no-referrer')
    reply.header('X-Frame-Options', 'DENY')
    reply.header('Cache-Control', 'no-store')
    reply.header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  })

  app.get('/health', {
    schema: {
      response: { 200: {
        type: 'object', required: ['status', 'service', 'version', 'timestamp'], additionalProperties: false,
        properties: {
          status: { const: 'ok' }, service: { const: 'open-harness-web' },
          version: { type: 'string' }, timestamp: { type: 'string', format: 'date-time' },
        },
      } },
    },
  }, async (): Promise<HealthResponse> => ({
    status: 'ok', service: 'open-harness-web', version: '0.1.0', timestamp: new Date().toISOString(),
  }))

  app.get('/api/v1/bootstrap', {
    schema: { response: { 200: {
      type: 'object', additionalProperties: false,
      required: ['authentication', 'workbenchPreview', 'native', 'capabilities'],
      properties: {
        authentication: { const: 'not_configured' }, workbenchPreview: { type: 'boolean' },
        native: { type: 'object', additionalProperties: false, required: ['connected', 'baselineStatus'], properties: {
          connected: { const: false }, baselineStatus: { const: 'PENDING_VERIFICATION' },
        } },
        capabilities: { type: 'object', additionalProperties: false,
          required: ['login', 'sessions', 'messaging', 'files', 'tasks', 'administration'],
          properties: Object.fromEntries(['login', 'sessions', 'messaging', 'files', 'tasks', 'administration'].map(key => [key, { const: false }])),
        },
      },
    } } },
  }, async (): Promise<BootstrapResponse> => ({
    authentication: 'not_configured', workbenchPreview: mode !== 'production' && Boolean(options.preview),
    native: { connected: false, baselineStatus: 'PENDING_VERIFICATION' },
    capabilities: { login: false, sessions: false, messaging: false, files: false, tasks: false, administration: false },
  }))

  app.post('/api/v1/auth/login', async (_request, reply) => {
    return reply.code(503).send({ error: { code: 'AUTH_NOT_CONFIGURED', message: 'Web 登录尚未接通，请等待管理员初始化。' } })
  })
  // A browser flag, forged Cookie or supplied owner/UID must never grant access.
  app.all('/api/v1/*', async (_request, reply) => {
    return reply.code(401).send({ error: { code: 'UNAUTHENTICATED', message: '请先完成 Web 登录。' } })
  })

  if (options.webRoot) {
    await app.register(staticFiles, { root: options.webRoot, wildcard: false, index: false })
  }
  const uiRoutes = new Set(['/', '/login', '/workspace', '/admin/setup'])
  app.setNotFoundHandler((request, reply) => {
    const pathname = request.url.split('?')[0] ?? ''
    if (options.webRoot && request.method === 'GET' && uiRoutes.has(pathname) && request.headers.accept?.includes('text/html')) {
      return reply.type('text/html').sendFile('index.html')
    }
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: '请求的资源不存在。' } })
  })
  app.setErrorHandler((error, request, reply) => {
    const status = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined
    const code = typeof status === 'number' && status >= 400 && status <= 599 ? status : 500
    if (code >= 500) request.log.error({ code: 'REQUEST_FAILED' }, 'Request failed')
    return reply.code(code).send({ error: {
      code: code >= 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST',
      message: code >= 500 ? '服务暂时不可用。' : '请求格式不正确。',
    } })
  })
  return app
}
