import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const memberOrigin = process.env.OHW_MEMBER_ORIGIN ?? 'http://127.0.0.1:' + (process.env.OHW_PORT ?? '4310')
const adminOrigin = process.env.OHW_ADMIN_ORIGIN ?? 'http://127.0.0.1:' + (process.env.OHW_ADMIN_PORT ?? '4315')
if (new URL(memberOrigin).origin === new URL(adminOrigin).origin) throw new Error('Member and admin origins must be different')
const children = []
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true; process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
for (const site of ['member', 'admin']) {
  const child = spawn(process.execPath, ['dist/node/apps/gateway/src/index.js'], {
    cwd: fileURLToPath(new URL('../', import.meta.url)), stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production', OHW_SITE: site },
  })
  children.push(child)
  child.on('error', () => stop(1))
  child.on('exit', (code, signal) => { if (!stopping) stop(code ?? (signal ? 1 : 0)) })
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop())
