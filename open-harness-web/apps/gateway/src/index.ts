import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { buildApp } from './app.js'

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production'
const site = process.env.OHW_SITE === 'admin' ? 'admin' : 'member'
if (process.env.OHW_WORKBENCH_PREVIEW === '1') throw new Error('Layout preview is no longer available')
const port = Number(site === 'admin' ? process.env.OHW_ADMIN_PORT ?? 4315 : process.env.OHW_PORT ?? 4310)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid gateway port')
const origin = (site === 'admin' ? process.env.OHW_ADMIN_ORIGIN : process.env.OHW_MEMBER_ORIGIN)
  ?? `http://127.0.0.1:${mode === 'development' ? site === 'admin' ? process.env.OHW_ADMIN_WEB_PORT ?? 5175 : process.env.OHW_WEB_PORT ?? 5173 : port}`
const webRoot = mode === 'production' ? resolve('dist', site === 'admin' ? 'admin' : 'web') : undefined
if (webRoot) await access(resolve(webRoot, 'index.html'))
const app = await buildApp({ mode, site, origin, dbPath: resolve(process.env.OHW_DB_PATH ?? '.local/platform.sqlite'), webRoot, logger: true })
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close() })
try { await app.listen({ port, host: '127.0.0.1' }) }
catch { app.log.error('Gateway startup failed; check configured ports and build output'); await app.close(); process.exitCode = 1 }
