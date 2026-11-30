import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { buildApp } from './app.js'

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production'
const port = Number(process.env.OHW_PORT ?? 4310)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid OHW_PORT')
// R01 has no authentication. Listen locally; remote deployment is a later round.
const webRoot = mode === 'production' ? resolve('dist/web') : undefined
if (webRoot) await access(resolve(webRoot, 'index.html'))
const app = await buildApp({ mode, preview: process.env.OHW_WORKBENCH_PREVIEW === '1', webRoot, logger: true })
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void app.close() })
}
try {
  await app.listen({ port, host: '127.0.0.1' })
} catch {
  app.log.error('Gateway startup failed; check the configured port and build output')
  process.exitCode = 1
}
