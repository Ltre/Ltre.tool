import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const children = []
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
for (const args of [
  ['--import', 'tsx', 'apps/gateway/src/index.ts'],
  ['node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts'],
]) {
  const child = spawn(process.execPath, args, {
    cwd: root, stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'development', OHW_WORKBENCH_PREVIEW: process.env.OHW_WORKBENCH_PREVIEW ?? '1' },
  })
  children.push(child)
  child.on('error', error => { console.error(error.message); stop(1) })
  child.on('exit', (code, signal) => { if (!stopping) stop(code ?? (signal ? 1 : 0)) })
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop())
console.log('OpenHarnessWeb development: http://127.0.0.1:5173 (layout preview only, not logged in)')
