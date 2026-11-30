import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { resolve } from 'node:path'
import { PlatformStore } from '../apps/gateway/src/store.js'
import { hashPassword } from '../apps/gateway/src/security.js'

if (!process.stdin.isTTY || !process.stdout.isTTY) { process.stderr.write('请在本机交互终端运行；密码不接受命令行或环境变量输入。\n'); process.exit(1) }
let muted = false
const output = new Writable({ write(chunk, _encoding, callback) { if (!muted) process.stdout.write(chunk); callback() } })
const rl = createInterface({ input: process.stdin, output, terminal: true })
let inputClosed = false, terminalFailed = false
rl.on('error', () => { terminalFailed = true })
function closeInput() { if (inputClosed) return; inputClosed = true; try { rl.close() } catch { terminalFailed = true } }
async function password(prompt: string) {
  process.stdout.write(prompt)
  muted = true
  try { return await rl.question('') } finally { muted = false; process.stdout.write('\n') }
}
const store = new PlatformStore(resolve(process.env.OHW_DB_PATH ?? '.local/platform.sqlite'))
try {
  const setup = process.argv[2] === 'setup'
  if (setup === store.isInitialized()) throw new Error(setup ? '已初始化，不能重复创建首个管理员。' : '请先运行npm run setup。')
  const username = (await rl.question(setup ? '首个管理员用户名：' : '新成员用户名：')).trim().toLowerCase()
  if (!/^[a-z0-9_-]{3,32}$/.test(username)) throw new Error('用户名应为3～32位字母、数字、下划线或短横线。')
  const first = await password('密码（至少12位，输入不回显）：')
  const second = await password('再次输入密码：')
  if (first !== second || first.length < 12 || first.length > 128) throw new Error('两次密码须相同，长度12～128位。')
  let name = ''
  if (setup) {
    name = (await rl.question('平台客户端名（例如family-workbench）：')).trim()
    if (!/^[A-Za-z][A-Za-z0-9_-]{2,63}$/.test(name)) throw new Error('客户端名格式不正确。')
  }
  closeInput()
  if (terminalFailed) throw new Error('TERMINAL_UNAVAILABLE')
  const hash = await hashPassword(first)
  if (setup) store.initialize(username, hash, name)
  else store.addMember(username, hash)
  process.stdout.write(setup ? '管理员初始化完成，请到独立后台登录。\n' : '成员已创建，请使用成员站点登录。\n')
} catch {
  process.stderr.write('未完成：请核对初始化状态、用户名是否重复及上述输入要求；没有显示密码或数据库路径。\n')
  process.exitCode = 1
} finally { closeInput(); store.close() }
