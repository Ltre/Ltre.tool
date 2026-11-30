import Fastify, { LogController, type FastifyReply, type FastifyRequest } from 'fastify'
import staticFiles from '@fastify/static'
import { randomUUID } from 'node:crypto'
import { PlatformStore, type Identity } from './store.js'
import { hashPassword, safeEqual, verifyPassword } from './security.js'
import type { BootstrapResponse, HealthResponse, Site } from '../../../packages/contracts/src/index.js'

export interface AppOptions {
  mode?: 'development' | 'test' | 'production'
  site?: Site
  origin?: string
  store?: PlatformStore
  dbPath?: string
  webRoot?: string
  logger?: boolean
  preview?: boolean
}
let activePasswordChecks = 0
const userSchema = { type: 'object', additionalProperties: false, required: ['id', 'username', 'role'], properties: {
  id: { type: 'string' }, username: { type: 'string' }, role: { enum: ['member', 'admin'] },
} }
const sessionSchema = { type: 'object', additionalProperties: false,
  required: ['id', 'title', 'status', 'harness', 'nativeThreadId', 'createdAt', 'updatedAt'], properties: {
    id: { type: 'string' }, title: { type: 'string' }, status: { const: 'pending_native' },
    harness: { const: 'codex' }, nativeThreadId: { type: 'null' },
    createdAt: { type: 'string' }, updatedAt: { type: 'string' },
  },
}
const settingsSchema = { type: 'object', additionalProperties: false, required: ['clientName', 'revision', 'locked'], properties: {
  clientName: { type: 'string' }, revision: { type: 'integer' }, locked: { type: 'boolean' },
} }
const objectBody = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object', additionalProperties: false, required, properties,
})
function cookieValue(header: string | undefined, name: string) {
  const matches = (header ?? '').split(';').map(s => s.trim()).filter(s => s.startsWith(name + '='))
  return matches.length === 1 ? matches[0]!.slice(name.length + 1) : undefined
}
export async function buildApp(options: AppOptions = {}) {
  const mode = options.mode ?? 'production', site = options.site ?? 'member'
  if (options.preview) throw new Error('Unauthenticated workbench preview has been removed')
  const origin = options.origin ?? 'http://127.0.0.1:4310'
  const parsedOrigin = new URL(origin)
  if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== origin) throw new Error('Invalid public origin')
  if (mode === 'production' && parsedOrigin.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(parsedOrigin.hostname)) throw new Error('Production public origin requires HTTPS')
  if (!options.store && !options.dbPath) throw new Error('An explicit platform database is required')
  const store = options.store ?? new PlatformStore(options.dbPath!)
  const secure = mode === 'production' || parsedOrigin.protocol === 'https:'
  const cookieName = secure ? '__Host-ohw-' + site : 'ohw_' + site
  const cookie = (value: string, age: number) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`
  const identities = new WeakMap<FastifyRequest, Identity | null>()
  const dummyHash = await hashPassword('unused-' + randomUUID())
  const app = Fastify({
    logger: options.logger ? { redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers.set-cookie'] } : false,
    logController: new LogController({ disableRequestLogging: true }), bodyLimit: 16_384,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  })
  if (!options.store) app.addHook('onClose', async () => store.close())
  const fail = (reply: FastifyReply, status: number, code: string, message: string) => reply.code(status).send({ error: { code, message } })
  app.setErrorHandler((error, _request, reply) => {
    const status = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined
    const code = typeof status === 'number' && status >= 400 && status <= 599 ? status : 500
    return fail(reply, code, code >= 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST', code >= 500 ? '服务暂时不可用。' : '请求格式不正确。')
  })
  const requireUser = async (request: FastifyRequest, reply: FastifyReply) => {
    const actor = identities.get(request)
    if (!actor) return fail(reply, 401, 'UNAUTHENTICATED', '请先登录。')
    if (site === 'admin' && actor.user.role !== 'admin') return fail(reply, 403, 'FORBIDDEN', '没有管理权限。')
  }
  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0] ?? ''
    if (path === '/health') return
    if (request.headers.host !== parsedOrigin.host) return fail(reply, 421, 'WRONG_SITE', '站点地址不匹配。')
    if ((site === 'member' && (path.startsWith('/admin') || path.startsWith('/api/v1/admin'))) ||
        (site === 'admin' && (path.startsWith('/workspace') || path.startsWith('/api/v1/sessions')))) {
      return fail(reply, 404, 'NOT_FOUND', '请求的资源不存在。')
    }
    const token = cookieValue(request.headers.cookie, cookieName)
    const actor = store.identity(token, site)
    identities.set(request, actor)
    if (path.startsWith('/api/')) {
      if (request.headers.origin && request.headers.origin !== origin) return fail(reply, 403, 'ORIGIN_REJECTED', '请求来源不匹配。')
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        if (request.headers.origin !== origin || !request.headers['content-type']?.startsWith('application/json')) {
          return fail(reply, 403, 'ORIGIN_REJECTED', '请从当前站点提交请求。')
        }
        if (path !== '/api/v1/auth/login') {
          if (!actor) return fail(reply, 401, 'UNAUTHENTICATED', '请先登录。')
          if (!safeEqual(typeof request.headers['x-csrf-token'] === 'string' ? request.headers['x-csrf-token'] : undefined, actor.csrf)) {
            return fail(reply, 403, 'CSRF_REJECTED', '页面验证已失效，请刷新重试。')
          }
        }
      }
    }
  })
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'no-referrer').header('X-Frame-Options', 'DENY')
    reply.header('Cache-Control', 'no-store')
    reply.header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  })
  app.get('/health', { schema: { response: { 200: objectBody({
    status: { const: 'ok' }, service: { const: 'open-harness-web' }, version: { type: 'string' }, timestamp: { type: 'string', format: 'date-time' },
  }) } } }, async (): Promise<HealthResponse> => ({ status: 'ok', service: 'open-harness-web', version: '0.2.0', timestamp: new Date().toISOString() }))
  app.get('/api/v1/bootstrap', { schema: { response: { 200: objectBody({
    site: { enum: ['member', 'admin'] }, authentication: { enum: ['setup_required', 'anonymous', 'authenticated'] },
    user: { anyOf: [userSchema, { type: 'null' }] }, csrfToken: { type: ['string', 'null'] },
    native: objectBody({ connected: { const: false }, baselineStatus: { const: 'PENDING_VERIFICATION' } }),
    capabilities: objectBody({ login: { type: 'boolean' }, sessions: { type: 'boolean' }, administration: { type: 'boolean' },
      messaging: { const: false }, files: { const: false }, tasks: { const: false } }),
  }) } } }, async (request): Promise<BootstrapResponse> => {
    const actor = identities.get(request), initialized = store.isInitialized()
    return { site, authentication: actor ? 'authenticated' : initialized ? 'anonymous' : 'setup_required',
      user: actor?.user ?? null, csrfToken: actor?.csrf ?? null,
      native: { connected: false, baselineStatus: 'PENDING_VERIFICATION' },
      capabilities: { login: initialized, sessions: Boolean(actor) && site === 'member', administration: Boolean(actor) && site === 'admin',
        messaging: false, files: false, tasks: false } }
  })
  app.post<{ Body: { username: string; password: string } }>('/api/v1/auth/login', {
    schema: { body: objectBody({ username: { type: 'string', pattern: '^[a-zA-Z0-9_-]{3,32}$' }, password: { type: 'string', minLength: 1, maxLength: 128 } }),
      response: { 200: objectBody({ user: userSchema, csrfToken: { type: 'string' } }) } },
  }, async (request, reply) => {
    if (!store.isInitialized()) return fail(reply, 503, 'SETUP_REQUIRED', '请先由维护者在本机完成初始化。')
    const username = request.body.username.toLowerCase()
    if (!store.reserveLogin(site, request.ip, username) || activePasswordChecks >= 2) {
      reply.header('Retry-After', '900')
      return fail(reply, 429, 'LOGIN_LIMITED', '尝试过于频繁，请稍后再试。')
    }
    activePasswordChecks++
    let valid = false
    const user = store.findUser(username)
    try { valid = await verifyPassword(request.body.password, user?.password_hash ?? dummyHash) }
    finally { activePasswordChecks-- }
    if (!valid || !user || user.status !== 'active' || (site === 'admin' && user.role !== 'admin')) {
      return fail(reply, 401, 'INVALID_CREDENTIALS', '用户名或密码不正确。')
    }
    store.revoke(cookieValue(request.headers.cookie, cookieName), site)
    store.loginSucceeded(site, username)
    const login = store.createLogin(user.id, site)
    reply.header('Set-Cookie', cookie(login.token, 8 * 60 * 60))
    return { user: store.publicUser(user), csrfToken: login.csrf }
  })
  app.post('/api/v1/auth/logout', { preHandler: requireUser, schema: { body: objectBody({}) } }, async (request, reply) => {
    store.revoke(cookieValue(request.headers.cookie, cookieName), site)
    reply.header('Set-Cookie', cookie('', 0))
    return reply.code(204).send()
  })
  if (site === 'member') {
    app.get('/api/v1/sessions', { preHandler: requireUser, schema: { response: { 200: objectBody({ sessions: { type: 'array', items: sessionSchema } }) } } },
      async request => ({ sessions: store.listSessions(identities.get(request)!.user.id) }))
    app.post<{ Body: { title: string } }>('/api/v1/sessions', {
      preHandler: requireUser, schema: { body: objectBody({ title: { type: 'string', minLength: 1, maxLength: 120, pattern: '\\S' } }),
        response: { 201: objectBody({ session: sessionSchema }) } },
    }, async (request, reply) => {
      const session = store.createSession(identities.get(request)!.user.id, request.body.title.trim())
      return reply.code(201).send({ session })
    })
    app.get<{ Params: { id: string } }>('/api/v1/sessions/:id', {
      preHandler: requireUser, schema: { params: objectBody({ id: { type: 'string', format: 'uuid' } }), response: { 200: objectBody({ session: sessionSchema }) } },
    }, async (request, reply) => {
      const session = store.getSession(request.params.id, identities.get(request)!.user.id)
      return session ? { session } : fail(reply, 404, 'NOT_FOUND', '会话不存在或不可访问。')
    })
  } else {
    app.get('/api/v1/admin/settings', { preHandler: requireUser, schema: { response: { 200: settingsSchema } } }, async () => store.settings())
    app.patch<{ Body: { clientName: string; revision: number } }>('/api/v1/admin/settings', {
      preHandler: requireUser, schema: { body: objectBody({ clientName: { type: 'string', pattern: '^[A-Za-z][A-Za-z0-9_-]{2,63}$' }, revision: { type: 'integer', minimum: 1 } }),
        response: { 200: settingsSchema } },
    }, async (request, reply) => {
      const updated = store.updateSettings(identities.get(request)!.user.id, request.body.clientName, request.body.revision)
      return updated ?? fail(reply, 409, 'SETTINGS_CONFLICT', '设置已变化或已锁定，请刷新后重试。')
    })
  }
  app.all('/api/v1/*', { preHandler: requireUser }, async (_request, reply) => fail(reply, 404, 'NOT_FOUND', '此能力尚未接通。'))
  if (options.webRoot) await app.register(staticFiles, { root: options.webRoot, wildcard: false, index: false })
  const uiRoutes = new Set(site === 'member' ? ['/', '/login', '/workspace'] : ['/', '/login', '/setup'])
  app.setNotFoundHandler((request, reply) => options.webRoot && request.method === 'GET' && uiRoutes.has(request.url.split('?')[0] ?? '') && request.headers.accept?.includes('text/html')
    ? reply.type('text/html').sendFile('index.html') : fail(reply, 404, 'NOT_FOUND', '请求的资源不存在。'))

  return app
}
