import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { mkdir, mkdtemp, readFile, readdir } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { buildApp } from '../../apps/gateway/src/app.js'
import { PlatformStore } from '../../apps/gateway/src/store.js'
import { hashPassword, verifyPassword } from '../../apps/gateway/src/security.js'
import { fixturePassword, seedIdentities } from '../fixtures/identities.js'

const memberOrigin = 'http://member.test', adminOrigin = 'http://admin.test'
async function pair(t: TestContext, filename = ':memory:') {
  const store = new PlatformStore(filename), users = await seedIdentities(store)
  const member = await buildApp({ mode: 'test', site: 'member', origin: memberOrigin, store, webRoot: resolve('dist/web') })
  const admin = await buildApp({ mode: 'test', site: 'admin', origin: adminOrigin, store, webRoot: resolve('dist/admin') })
  t.after(async () => { await member.close(); await admin.close(); store.close() })
  return { store, users, member, admin }
}
type App = Awaited<ReturnType<typeof buildApp>>
async function login(app: App, origin: string, username = 'alice', password = fixturePassword) {
  const response = await app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: new URL(origin).host, origin, 'content-type': 'application/json' }, payload: { username, password } })
  assert.equal(response.statusCode, 200, response.body)
  const cookie = String(response.headers['set-cookie']).split(';')[0]!
  return { cookie, csrf: String(response.json().csrfToken), user: response.json().user }
}
const authHeaders = (origin: string, identity: { cookie: string; csrf: string }) => ({ host: new URL(origin).host, origin, cookie: identity.cookie, 'x-csrf-token': identity.csrf, 'content-type': 'application/json' })

test('R02 public health and setup state are real and never create default identities', async t => {
  const store = new PlatformStore(':memory:')
  const app = await buildApp({ mode: 'test', store, origin: memberOrigin })
  t.after(async () => { await app.close(); store.close() })
  const health = await app.inject('/health')
  assert.equal(health.statusCode, 200)
  assert.equal(health.json().version, '0.2.0')
  assert.equal(health.headers['cache-control'], 'no-store')
  const response = await app.inject({ url: '/api/v1/bootstrap', headers: { host: 'member.test' } })
  assert.equal(response.json().authentication, 'setup_required')
  assert.equal(response.json().user, null)
  assert.equal(response.json().native.connected, false)
  assert.equal(response.json().native.baselineStatus, 'PENDING_VERIFICATION')
  const attempt = await app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'member.test', origin: memberOrigin }, payload: { username: 'alice', password: fixturePassword } })
  assert.equal(attempt.statusCode, 503)
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM web_users').get()?.n, 0)
  await assert.rejects(buildApp({ mode: 'production', store, preview: true }), /preview/)
})

test('passwords have independent salts, strong verification and never echo in login responses', async t => {
  const { store, member } = await pair(t)
  const alice = store.findUser('alice')!, bob = store.findUser('bob')!
  assert.notEqual(alice.password_hash, bob.password_hash)
  assert.equal(await verifyPassword(fixturePassword, alice.password_hash), true)
  assert.equal(await verifyPassword('incorrect', alice.password_hash), false)
  assert.notEqual(await hashPassword(fixturePassword), alice.password_hash)
  const identity = await login(member, memberOrigin)
  const bootstrap = await member.inject({ url: '/api/v1/bootstrap', headers: authHeaders(memberOrigin, identity) })
  assert.equal(bootstrap.json().authentication, 'authenticated')
  assert.deepEqual(Object.keys(bootstrap.json().user).sort(), ['id', 'role', 'username'])
  assert.ok(!bootstrap.body.includes('password_hash'))
  assert.ok(!bootstrap.body.includes(fixturePassword))
  const row = store.db.prepare('SELECT token_hash FROM auth_sessions LIMIT 1').get()
  assert.notEqual(row?.token_hash, identity.cookie.split('=')[1])
})

test('authenticated create/list/open persists two native-pending sessions and rejects owner/UID injection', async t => {
  const { member, store } = await pair(t), identity = await login(member, memberOrigin), headers = authHeaders(memberOrigin, identity)
  const ids: string[] = []
  for (const title of ['第一条会话', '第二条会话']) {
    const response = await member.inject({ method: 'POST', url: '/api/v1/sessions', headers, payload: { title } })
    assert.equal(response.statusCode, 201)
    assert.equal(response.json().session.status, 'pending_native')
    assert.equal(response.json().session.nativeThreadId, null)
    ids.push(response.json().session.id)
  }
  assert.notEqual(ids[0], ids[1])
  const list = await member.inject({ url: '/api/v1/sessions', headers })
  assert.equal(list.json().sessions.length, 2)
  const opened = await member.inject({ url: '/api/v1/sessions/' + ids[0], headers })
  assert.equal(opened.json().session.title, '第一条会话')
  for (const extra of [{ owner: 'bob' }, { uid: 0 }, { role: 'admin' }, { threadId: 'forged' }]) {
    const response = await member.inject({ method: 'POST', url: '/api/v1/sessions', headers, payload: { title: 'forged', ...extra } })
    assert.equal(response.statusCode, 400)
  }
  const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => member.inject({ method: 'POST', url: '/api/v1/sessions', headers, payload: { title: 'parallel-' + i } })))
  assert.ok(parallel.every(response => response.statusCode === 201))
  const seqs = store.db.prepare('SELECT local_seq FROM sessions').all().map(row => row.local_seq)
  assert.equal(new Set(seqs).size, 10)
})

test('other members and renamed/copied cookies cannot read sessions or gain admin identity', async t => {
  const { member, admin } = await pair(t), alice = await login(member, memberOrigin), bob = await login(member, memberOrigin, 'bob')
  const made = await member.inject({ method: 'POST', url: '/api/v1/sessions', headers: authHeaders(memberOrigin, alice), payload: { title: 'alice-private' } })
  const id = made.json().session.id
  const denied = await member.inject({ url: '/api/v1/sessions/' + id, headers: authHeaders(memberOrigin, bob) })
  const absent = await member.inject({ url: '/api/v1/sessions/' + randomUUID(), headers: authHeaders(memberOrigin, bob) })
  assert.equal(denied.statusCode, 404)
  assert.equal(denied.body, absent.body)
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: authHeaders(memberOrigin, bob) })).json().sessions.length, 0)
  for (const cookie of [alice.cookie, alice.cookie.replace('ohw_member=', 'ohw_admin='), 'ohw_admin=forged', alice.cookie + '; ' + alice.cookie]) {
    const response = await admin.inject({ url: '/api/v1/admin/settings', headers: { host: 'admin.test', cookie } })
    assert.equal(response.statusCode, 401)
  }
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: { host: 'member.test', cookie: alice.cookie + '; ' + alice.cookie } })).statusCode, 401)
  const wrongRole = await admin.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'admin.test', origin: adminOrigin }, payload: { username: 'alice', password: fixturePassword } })
  assert.equal(wrongRole.statusCode, 401)
  assert.equal(wrongRole.headers['set-cookie'], undefined)
  const adminAsMember = await login(member, memberOrigin, 'maintainer')
  assert.equal((await member.inject({ url: '/api/v1/admin/settings', headers: authHeaders(memberOrigin, adminAsMember) })).statusCode, 404)
})

test('Host, exact Origin and CSRF gates reject cross-site mutation, missing/forged tokens and arbitrary RPC', async t => {
  const { member } = await pair(t), alice = await login(member, memberOrigin), headers = authHeaders(memberOrigin, alice)
  assert.equal((await member.inject({ url: '/api/v1/bootstrap', headers: { host: 'admin.test' } })).statusCode, 421)
  for (const override of [{ origin: 'http://evil.member.test' }, { origin: adminOrigin }, { origin: 'null' }, { origin: '' }, { 'x-csrf-token': '' }, { 'x-csrf-token': 'forged' }]) {
    const response = await member.inject({ method: 'POST', url: '/api/v1/sessions', headers: { ...headers, ...override }, payload: { title: 'blocked' } })
    assert.equal(response.statusCode, 403)
    assert.equal(response.headers['access-control-allow-origin'], undefined)
  }
  const noOrigin = await member.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'member.test' }, payload: { username: 'alice', password: fixturePassword } })
  assert.equal(noOrigin.statusCode, 403)
  const noCsrfLogout = await member.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: { ...headers, 'x-csrf-token': '' }, payload: {} })
  assert.equal(noCsrfLogout.statusCode, 403)
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers })).statusCode, 200)
  const rpc = await member.inject({ method: 'POST', url: '/api/v1/rpc', headers, payload: { method: 'command/exec', uid: 0 } })
  assert.equal(rpc.statusCode, 404)
})

test('logout, rotation, expiry and disabled accounts invalidate server-side sessions', async t => {
  const { member, store, users } = await pair(t)
  const first = await login(member, memberOrigin)
  const secondResponse = await member.inject({ method: 'POST', url: '/api/v1/auth/login', headers: authHeaders(memberOrigin, first), payload: { username: 'alice', password: fixturePassword } })
  assert.equal(secondResponse.statusCode, 200)
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: authHeaders(memberOrigin, first) })).statusCode, 401)
  const second = { cookie: String(secondResponse.headers['set-cookie']).split(';')[0]!, csrf: secondResponse.json().csrfToken }
  const logout = await member.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: authHeaders(memberOrigin, second), payload: {} })
  assert.equal(logout.statusCode, 204)
  assert.match(String(logout.headers['set-cookie']), /Max-Age=0/)
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: authHeaders(memberOrigin, second) })).statusCode, 401)
  const expired = await login(member, memberOrigin)
  store.db.prepare('UPDATE auth_sessions SET expires_at=0').run()
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: authHeaders(memberOrigin, expired) })).statusCode, 401)
  const disabled = await login(member, memberOrigin)
  store.db.prepare("UPDATE web_users SET status='disabled' WHERE id=?").run(users.alice.id)
  assert.equal((await member.inject({ url: '/api/v1/sessions', headers: authHeaders(memberOrigin, disabled) })).statusCode, 401)
})

test('admin initialization is one-time, settings persist with revision/lock protection and production cookies are host-only', async t => {
  const { admin, store } = await pair(t)
  assert.throws(() => store.initialize('secondadmin', 'unused', 'other-name'), /ALREADY_INITIALIZED/)
  const maintenance = store.db.prepare("SELECT actor_id FROM audit_events WHERE action LIKE 'maintenance.%'").all()
  assert.ok(maintenance.length > 0 && maintenance.every(row => row.actor_id === null))
  const identity = await login(admin, adminOrigin, 'maintainer'), headers = authHeaders(adminOrigin, identity)
  const old = (await admin.inject({ url: '/api/v1/admin/settings', headers })).json()
  const saved = await admin.inject({ method: 'PATCH', url: '/api/v1/admin/settings', headers, payload: { clientName: 'updated-family', revision: old.revision } })
  assert.equal(saved.statusCode, 200)
  assert.equal(saved.json().revision, old.revision + 1)
  const stale = await admin.inject({ method: 'PATCH', url: '/api/v1/admin/settings', headers, payload: { clientName: 'stale-value', revision: old.revision } })
  assert.equal(stale.statusCode, 409)
  store.db.prepare("UPDATE settings SET locked=1 WHERE name='clientInfo.name'").run()
  const locked = await admin.inject({ method: 'PATCH', url: '/api/v1/admin/settings', headers, payload: { clientName: 'locked-value', revision: saved.json().revision } })
  assert.equal(locked.statusCode, 409)
  assert.equal(store.settings().clientName, 'updated-family')
  assert.equal(store.db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='settings.clientName.update'").get()?.n, 1)
  assert.equal(store.db.prepare("SELECT actor_id FROM audit_events WHERE action='settings.clientName.update'").get()?.actor_id, identity.user.id)
  const production = await buildApp({ mode: 'production', site: 'admin', origin: 'https://admin.example.test', store })
  t.after(() => production.close())
  const response = await production.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'admin.example.test', origin: 'https://admin.example.test' }, payload: { username: 'maintainer', password: fixturePassword } })
  assert.equal(response.statusCode, 200)
  const cookie = String(response.headers['set-cookie'])
  assert.match(cookie, /^__Host-ohw-admin=/)
  assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/); assert.match(cookie, /Secure/)
  assert.ok(!cookie.includes('Domain='))
})

test('persistent login limits survive reopening; wrong passwords never create cookies', async t => {
  await mkdir('test/.runtime/R02', { recursive: true })
  const dir = await mkdtemp(resolve('test/.runtime/R02/rate-')), filename = resolve(dir, 'platform.sqlite')
  const store = new PlatformStore(filename)
  await seedIdentities(store)
  const app = await buildApp({ mode: 'test', store, origin: memberOrigin })
  for (let i = 0; i < 5; i++) {
    const response = await app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'member.test', origin: memberOrigin }, payload: { username: 'alice', password: 'incorrect' } })
    assert.equal(response.statusCode, 401)
    assert.equal(response.headers['set-cookie'], undefined)
  }
  await app.close(); store.close()
  const reopened = new PlatformStore(filename), next = await buildApp({ mode: 'test', store: reopened, origin: memberOrigin })
  t.after(async () => { await next.close(); reopened.close() })
  const limited = await next.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { host: 'member.test', origin: memberOrigin }, payload: { username: 'alice', password: fixturePassword } })
  assert.equal(limited.statusCode, 429)
  assert.equal(limited.headers['retry-after'], '900')
})

test('SQLite WAL data and auth survive full store/app restart; future schema is never silently downgraded', async t => {
  await mkdir('test/.runtime/R02', { recursive: true })
  const dir = await mkdtemp(resolve('test/.runtime/R02/persist-')), filename = resolve(dir, 'platform.sqlite')
  const store = new PlatformStore(filename), users = await seedIdentities(store)
  const app = await buildApp({ mode: 'test', store, origin: memberOrigin }), identity = await login(app, memberOrigin)
  const headers = authHeaders(memberOrigin, identity)
  const created = await app.inject({ method: 'POST', url: '/api/v1/sessions', headers, payload: { title: 'persisted' } })
  assert.equal(store.db.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal')
  await app.close(); store.close()
  const reopened = new PlatformStore(filename), next = await buildApp({ mode: 'test', store: reopened, origin: memberOrigin })
  assert.equal((await next.inject({ url: '/api/v1/sessions', headers })).json().sessions[0].title, 'persisted')
  assert.equal(reopened.getSession(created.json().session.id, users.alice.id)?.title, 'persisted')
  await next.close(); reopened.db.exec('PRAGMA user_version=99'); reopened.close()
  assert.throws(() => new PlatformStore(filename), /UNSUPPORTED_DATABASE_VERSION/)
  const inspect = new DatabaseSync(filename)
  t.after(() => inspect.close())
  assert.equal(inspect.prepare('PRAGMA user_version').get()?.user_version, 99)
})

test('both built sites have working deep links and never expose the other program, missing assets, sources or DB', async t => {
  const { member, admin } = await pair(t)
  for (const [app, host, routes] of [[member, 'member.test', ['/', '/login', '/workspace']], [admin, 'admin.test', ['/', '/login', '/setup']]] as const) {
    for (const url of routes) {
      const response = await app.inject({ url, headers: { host, accept: 'text/html' } })
      assert.equal(response.statusCode, 200, url)
      assert.match(response.headers['content-type'] ?? '', /text\/html/)
      assert.match(response.headers['content-security-policy'] ?? '', /frame-ancestors 'none'/)
    }
    for (const url of ['/assets/missing.js', '/.local/platform.sqlite', '/apps/gateway/src/store.ts', '/%2e%2e/package.json']) {
      assert.equal((await app.inject({ url, headers: { host, accept: 'text/html' } })).statusCode, 404)
    }
  }
  assert.equal((await member.inject({ url: '/admin/setup', headers: { host: 'member.test', accept: 'text/html' } })).statusCode, 404)
  assert.equal((await admin.inject({ url: '/workspace', headers: { host: 'admin.test', accept: 'text/html' } })).statusCode, 404)
  const memberScripts = (await readdir('dist/web/assets')).filter(name => name.endsWith('.js'))
  for (const name of memberScripts) assert.ok(!(await readFile('dist/web/assets/' + name, 'utf8')).includes('/api/v1/admin/settings'))
})

test('malformed/oversized requests and schema errors are sanitized and baseline remains unverified', async t => {
  const { member } = await pair(t), headers = { host: 'member.test', origin: memberOrigin, 'content-type': 'application/json' }
  const malformed = await member.inject({ method: 'POST', url: '/api/v1/auth/login', headers, payload: '{broken' })
  assert.equal(malformed.statusCode, 400)
  assert.deepEqual(malformed.json(), { error: { code: 'INVALID_REQUEST', message: '请求格式不正确。' } })
  assert.equal((await member.inject({ method: 'POST', url: '/api/v1/auth/login', headers, payload: { username: 'alice', password: 'x'.repeat(20_000) } })).statusCode, 413)
  const baseline = JSON.parse(await readFile('docs/compat/codex/baseline.json', 'utf8'))
  assert.equal(baseline.status, 'PENDING_VERIFICATION')
  assert.equal(baseline.appServer.protocolSchemaSha256, null)
})
