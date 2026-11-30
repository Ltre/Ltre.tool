#!/usr/bin/env node
// Run with Node.js; no npm dependencies or network access required.
import { spawnSync } from 'node:child_process'
import { lstat, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const relative = '.local/remote-test'
const target = join(project, relative)
const templates = {
  'ssh-connection.json': JSON.stringify({
    host: '',
    port: 22,
    username: '',
    authentication: 'password',
    password: '',
    privateKeyPath: '',
  }, null, 2) + '\n',
  known_hosts: '',
}

function command(executable, args) {
  const result = spawnSync(executable, args, {
    cwd: project, encoding: 'utf8', windowsHide: true,
  })
  if (result.error || result.status !== 0) {
    throw new Error(`${executable} 执行失败；请检查工具是否可用及当前用户权限。`)
  }
  return result.stdout
}

async function inspect(path, kind) {
  try {
    const info = await lstat(path)
    if (info.isSymbolicLink() || !(kind === 'directory' ? info.isDirectory() : info.isFile())) {
      throw new Error('目标中存在链接或不匹配的文件类型；请人工检查，未覆盖该目标。')
    }
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

async function main() {
  if (process.argv.length > 2) {
    if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
      console.log('用法：node <项目路径>/tool/local-setup/init-private-config.mjs\n初始化本机 .local/ 私有目录及空配置，保留已有文件；不连接 VPS。')
      return
    }
    throw new Error('不接受连接参数或密码；请运行后在本机编辑私有配置。')
  }

  // Check every planned path before creating private files. Do not repair Git
  // rules automatically or read an existing credential file.
  const paths = [relative, ...Object.keys(templates).map(name => `${relative}/${name}`),
    `${relative}/private-output`, `${relative}/private-output/ignore-check.txt`]
  command('git', ['rev-parse', '--show-toplevel'])
  const tracked = command('git', ['ls-files', '-z', '--', relative])
  if (tracked.length) throw new Error('私有目录内已有 Git 跟踪文件；请先人工处理，本次未生成文件。')
  for (const path of paths) {
    command('git', ['check-ignore', '--quiet', '--no-index', '--', path])
  }

  // Reject symlinks/junctions before touching the private directory tree.
  await inspect(join(project, '.local'), 'directory')
  await inspect(target, 'directory')
  await inspect(join(target, 'private-output'), 'directory')
  for (const name of Object.keys(templates)) await inspect(join(target, name), 'file')

  await mkdir(join(project, '.local'), { recursive: true, mode: 0o700 })
  let created = false
  try {
    await mkdir(target, { mode: 0o700 })
    created = true
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    await inspect(target, 'directory')
  }
  if (!created) console.log('保留已有私有目录及权限；请确认其仅允许可信用户访问。')
  if (process.platform === 'win32') console.log('Windows：本工具不设置 NTFS ACL；填写真实凭据前请检查并限制私有目录的访问权限。')
  await mkdir(join(target, 'private-output'), { recursive: true, mode: 0o700 })
  for (const [name, contents] of Object.entries(templates)) {
    try {
      await writeFile(join(target, name), contents, { flag: 'wx', mode: 0o600 })
      console.log(`已创建：${relative}/${name}`)
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      await inspect(join(target, name), 'file')
      console.log(`已保留：${relative}/${name}`)
    }
  }
  console.log(`就绪：${target}\n请在本机填写 ssh-connection.json，并核验主机指纹后填写 known_hosts。\n本工具不会登录、上传或显示连接信息。`)
}

main().catch(() => {
  // Never print child-process output or filesystem error objects containing
  // environment details. No credential content is ever read by this tool.
  console.error('初始化失败。请检查 Git 忽略/跟踪状态、路径类型、Git/系统工具及文件权限；已有文件未被覆盖。')
  process.exitCode = 1
})
