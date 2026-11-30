import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { buildApp } from '../../apps/gateway/src/app.js'

test('real gateway health is available without claiming native readiness', async t => {
  const app = await buildApp()
  t.after(() => app.close())
  const response = await app.inject({ method: 'GET', url: '/health' })
  assert.equal(response.statusCode, 200)
  assert.equal(response.json().service, 'open-harness-web')
  assert.equal(response.json().status, 'ok')
  assert.ok(Number.isFinite(Date.parse(response.json().timestamp)))
  assert.equal(response.headers['cache-control'], 'no-store')
  assert.equal(response.headers['x-content-type-options'], 'nosniff')
  const bootstrap = (await app.inject('/api/v1/bootstrap')).json()
  assert.equal(bootstrap.workbenchPreview, false)
  assert.equal(bootstrap.native.connected, false)
  assert.equal(bootstrap.native.baselineStatus, 'PENDING_VERIFICATION')
  assert.ok(Object.values(bootstrap.capabilities).every(value => value === false))
})

test('explicit development layout preview grants no business API access', async t => {
  const app = await buildApp({ mode: 'test', preview: true })
  t.after(() => app.close())
  assert.equal((await app.inject('/api/v1/bootstrap')).json().workbenchPreview, true)
  for (const url of ['/api/v1/sessions', '/api/v1/admin/users', '/api/v1/sessions/other/workspace/items/forged']) {
    const response = await app.inject({ url, headers: { cookie: 'session=forged; ohw:layout-preview=1', 'x-owner-id': 'admin' } })
    assert.equal(response.statusCode, 401, url)
    assert.equal(response.json().error.code, 'UNAUTHENTICATED')
    assert.equal(response.headers['set-cookie'], undefined)
  }
  const native = await app.inject({ method: 'POST', url: '/api/v1/rpc', payload: { method: 'command/exec', uid: 0 } })
  assert.equal(native.statusCode, 401)
})

test('production rejects preview configuration at startup', async () => {
  await assert.rejects(buildApp({ mode: 'production', preview: true }), /forbidden in production/)
})

test('login is explicitly unavailable, never a fake success or cookie', async t => {
  const app = await buildApp({ mode: 'test', preview: true })
  t.after(() => app.close())
  const response = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { username: 'test-only', password: 'not-a-real-secret' } })
  assert.equal(response.statusCode, 503)
  assert.equal(response.json().error.code, 'AUTH_NOT_CONFIGURED')
  assert.equal(response.headers['set-cookie'], undefined)
  assert.ok(!response.body.includes('not-a-real-secret'))
})

test('malformed and oversized requests fail with sanitized errors', async t => {
  const app = await buildApp()
  t.after(() => app.close())
  const malformed = await app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { 'content-type': 'application/json' }, payload: '{broken' })
  assert.equal(malformed.statusCode, 400)
  assert.deepEqual(malformed.json(), { error: { code: 'INVALID_REQUEST', message: '请求格式不正确。' } })
  const oversized = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { text: 'x'.repeat(20_000) } })
  assert.equal(oversized.statusCode, 413)
})

test('built SPA supports known deep links; API/assets/source are never HTML fallbacks', async t => {
  const app = await buildApp({ webRoot: resolve('dist/web') })
  t.after(() => app.close())
  for (const url of ['/', '/login', '/workspace', '/admin/setup']) {
    const response = await app.inject({ url, headers: { accept: 'text/html' } })
    assert.equal(response.statusCode, 200, url)
    assert.match(response.headers['content-type'] ?? '', /text\/html/)
    assert.ok(response.body.includes('<div id="app"></div>'))
    assert.match(response.headers['content-security-policy'] ?? '', /frame-ancestors 'none'/)
  }
  for (const url of ['/assets/missing.js', '/docs/compat/codex/baseline.json', '/%2e%2e/package.json', '/apps/gateway/src/app.ts']) {
    const response = await app.inject({ url, headers: { accept: 'text/html' } })
    assert.equal(response.statusCode, 404, url)
    assert.equal(response.json().error.code, 'NOT_FOUND')
  }
  assert.equal((await app.inject({ url: '/api/v1/not-real', headers: { accept: 'text/html' } })).statusCode, 401)
})

test('compatibility baseline remains explicitly unverified with no fabricated hashes', async () => {
  const baseline = JSON.parse(await readFile('docs/compat/codex/baseline.json', 'utf8'))
  assert.equal(baseline.status, 'PENDING_VERIFICATION')
  assert.equal(baseline.codex.executableSha256, null)
  assert.equal(baseline.appServer.protocolSchemaSha256, null)
  assert.ok(Object.values(baseline.tests).every(value => value === 'NOT_RUN'))
})
