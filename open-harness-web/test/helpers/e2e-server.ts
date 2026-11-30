import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { PlatformStore } from '../../apps/gateway/src/store.js'
import { buildApp } from '../../apps/gateway/src/app.js'
import { seedIdentities } from '../fixtures/identities.js'
await mkdir('test/.runtime/R02', { recursive: true })
await writeFile('test/.runtime/R02/dev-canary.txt', 'R02-private-development-canary')
const folder = await mkdtemp(resolve('test/.runtime/R02/e2e-')), dbPath = resolve(folder, 'platform.sqlite')
const store = new PlatformStore(dbPath)
await seedIdentities(store)
const kind = process.argv[2]
if (kind === 'dev') {
  store.close()
  const child = spawn(process.execPath, ['scripts/dev.mjs'], {
    stdio: 'inherit', env: { ...process.env, OHW_DB_PATH: dbPath, OHW_PORT: '4312', OHW_ADMIN_PORT: '4314', OHW_WEB_PORT: '5174', OHW_ADMIN_WEB_PORT: '5176',
      OHW_MEMBER_ORIGIN: 'http://127.0.0.1:5174', OHW_ADMIN_ORIGIN: 'http://127.0.0.1:5176' },
  })
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => child.kill(signal))
  child.on('error', () => { process.exitCode = 1 })
  child.on('exit', code => { process.exitCode = code ?? 1 })
} else {
  // Real built assets + real persisted auth. HTTP test mode is not a production TLS proof.
  const member = await buildApp({ mode: 'test', site: 'member', origin: 'http://127.0.0.1:4311', store, webRoot: resolve('dist/web') })
  const admin = await buildApp({ mode: 'test', site: 'admin', origin: 'http://127.0.0.1:4313', store, webRoot: resolve('dist/admin') })
  await member.listen({ host: '127.0.0.1', port: 4311 }); await admin.listen({ host: '127.0.0.1', port: 4313 })
  async function stop() { await member.close(); await admin.close(); store.close() }
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void stop() })
}
