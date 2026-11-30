import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const memberOrigin = process.env.OHW_MEMBER_ORIGIN ?? 'http://127.0.0.1:' + (process.env.OHW_WEB_PORT ?? '5173')
const adminOrigin = process.env.OHW_ADMIN_ORIGIN ?? 'http://127.0.0.1:' + (process.env.OHW_ADMIN_WEB_PORT ?? '5175')
if (new URL(memberOrigin).origin === new URL(adminOrigin).origin) throw new Error('Member and admin origins must be different')
const children = []
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true; process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
const targets = [
  { args: ['--import', 'tsx', 'apps/gateway/src/index.ts'], site: 'member' },
  { args: ['--import', 'tsx', 'apps/gateway/src/index.ts'], site: 'admin' },
  { args: ['scripts/vite.mjs'], site: 'member' },
  { args: ['scripts/vite.mjs'], site: 'admin' },
]
for (const target of targets) {
  const child = spawn(process.execPath, target.args, { cwd: root, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'development', OHW_SITE: target.site, OHW_WORKBENCH_PREVIEW: '0' } })
  children.push(child)
  child.on('error', () => stop(1))
  child.on('exit', (code, signal) => { if (!stopping) stop(code ?? (signal ? 1 : 0)) })
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop())
console.log('Member: http://127.0.0.1:' + (process.env.OHW_WEB_PORT ?? '5173'))
console.log('Admin:  http://127.0.0.1:' + (process.env.OHW_ADMIN_WEB_PORT ?? '5175'))
