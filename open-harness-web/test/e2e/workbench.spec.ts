import { test, expect, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fixturePassword } from '../fixtures/identities.js'
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
const evidence = resolve(`test/evidence/${date}/R02`)

test.beforeEach(async ({ page }, testInfo) => {
  const failures: Array<{ path: string; status?: number; error?: string; body?: string }> = []
  page.on('requestfailed', request => {
    const path = new URL(request.url()).pathname
    if (path.includes('/src/') || path.includes('/node_modules/')) failures.push({ path, error: request.failure()?.errorText })
  })
  page.on('response', async response => {
    const path = new URL(response.url()).pathname
    if (!response.ok() && (path.includes('/src/') || path.includes('/node_modules/'))) {
      let body = ''
      try { body = (await response.text()).slice(0, 2000) } catch {}
      failures.push({ path, status: response.status(), body })
    }
  })
  // Keep only public source-module diagnostics; never capture API bodies/headers/cookies.
  ;(page as Page & { moduleFailures?: typeof failures }).moduleFailures = failures
})
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    const failures = (page as Page & { moduleFailures?: unknown[] }).moduleFailures ?? []
    await writeFile(testInfo.outputPath('module-failures.json'), JSON.stringify(failures, null, 2))
  }
})

async function capture(page: Page, name: string) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: resolve(evidence, name + '.png'), fullPage: true }) }
async function memberLogin(page: Page, username = 'alice', base = 'http://127.0.0.1:5174') {
  await page.goto(base + '/workspace'); await expect(page).toHaveURL(base + '/login')
  await page.getByLabel('用户名', { exact: true }).fill(username)
  await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(base + '/workspace')
}
async function adminLogin(page: Page, base = 'http://127.0.0.1:5176') {
  await page.goto(base + '/setup'); await expect(page).toHaveURL(base + '/login')
  await page.getByLabel('管理员用户名').fill('maintainer'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  await page.getByRole('button', { name: '登录管理后台' }).click()
  await expect(page).toHaveURL(base + '/setup')
}

test('real login rejects wrong password, allows retry, and no longer offers unauthenticated preview', async ({ page }) => {
  await page.goto('/workspace'); await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('工作台服务在线')).toBeVisible()
  await expect(page.getByRole('button', { name: '预览工作台', exact: true })).toBeHidden()
  await page.getByLabel('用户名', { exact: true }).fill('alice'); await page.getByLabel('密码', { exact: true }).fill('incorrect-password')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('用户名或密码不正确')
  await expect(page.getByLabel('密码', { exact: true })).toBeEnabled()
  await expect(page.getByLabel('密码', { exact: true })).toHaveValue('')
  await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/workspace$/)
  await expect(page.getByRole('link', { name: /管理界面预览/ })).toBeHidden()
})

test('desktop creates two persistent sessions, opens them and keeps selection after refresh and fresh login', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  await memberLogin(page)
  const entries = page.getByRole('navigation', { name: '已保存会话' }).getByRole('link')
  const before = await entries.count()
  const ids: string[] = []
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: '新建会话', exact: true }).click()
    await expect(page).toHaveURL(/session=/)
    await expect(entries).toHaveCount(before + i + 1)
    ids.push(new URL(page.url()).searchParams.get('session')!)
  }
  expect(ids[0]).not.toBe(ids[1])
  await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  await expect(page.getByRole('button', { name: '发送尚未接通' })).toBeDisabled()
  await page.reload(); await expect(entries).toHaveCount(before + 2)
  expect(new URL(page.url()).searchParams.get('session')).toBe(ids[1])
  await capture(page, 'member-sessions-desktop')
  await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL(/\/login$/)
  await memberLogin(page); await expect(entries).toHaveCount(before + 2)
  await entries.filter({ has: page.locator('small', { hasText: '待连接 Codex' }) }).first().click()
  await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  expect(errors).toEqual([])
})

test('theme and original empty views remain usable without pretending native/log/file services are connected', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 }); await memberLogin(page)
  await page.getByRole('tab', { name: '日志回显' }).click()
  await expect(page.getByRole('heading', { name: '暂无日志' })).toBeVisible()
  await page.getByRole('tab', { name: '原生回显' }).click()
  await page.getByRole('button', { name: '切换深色主题' }).click(); await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload(); await expect(page.locator('html')).toHaveClass(/dark/)
  await capture(page, 'member-dark')
})

test('phone session navigation and file/task drawers work with real saved sessions and no overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await memberLogin(page, 'bob')
  await page.getByRole('button', { name: '打开会话导航' }).click()
  const nav = page.getByRole('dialog', { name: '会话导航', exact: true }); await expect(nav).toBeVisible()
  await nav.getByRole('button', { name: '新建会话', exact: true }).click()
  await expect(nav).toBeHidden()
  await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  await capture(page, 'member-mobile')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '打开文件与任务' }).click()
  const resources = page.getByRole('dialog', { name: '文件与任务', exact: true }); await expect(resources).toBeVisible()
  await resources.getByRole('tab', { name: /任务/ }).click()
  await expect(resources.getByText('任务队列', { exact: true })).toBeVisible()
  await capture(page, 'member-mobile-tasks'); await page.keyboard.press('Escape'); await expect(resources).toBeHidden()
})

test('admin is a separate application with its own login; member credentials cannot enter it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 }); await memberLogin(page)
  await page.goto('http://127.0.0.1:5176/setup'); await expect(page).toHaveURL('http://127.0.0.1:5176/login')
  await page.getByLabel('管理员用户名').fill('alice'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  await page.getByRole('button', { name: '登录管理后台' }).click()
  await expect(page.getByRole('alert')).toContainText('用户名或密码不正确')
  await page.getByLabel('管理员用户名').fill('maintainer'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  await page.getByRole('button', { name: '登录管理后台' }).click(); await expect(page).toHaveURL('http://127.0.0.1:5176/setup')
  await page.getByLabel(/App Server 客户端名称/).fill('family-r02-browser')
  await page.getByRole('button', { name: '保存客户端名称' }).click()
  await expect(page.getByRole('status')).toContainText('设置已保存')
  await page.reload(); await expect(page.getByLabel(/App Server 客户端名称/)).toHaveValue('family-r02-browser')
  await expect(page.getByText('PENDING_VERIFICATION', { exact: true })).toBeVisible()
  await capture(page, 'admin-setup-desktop')
  await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL('http://127.0.0.1:5176/login')
  await page.goto('http://127.0.0.1:5174/workspace'); await expect(page).toHaveURL('http://127.0.0.1:5174/workspace')
})

test('logout invalidates the old cookie and another user cannot open a saved session', async ({ page }) => {
  await memberLogin(page)
  await page.getByRole('button', { name: '新建会话', exact: true }).click()
  await expect(page).toHaveURL(/session=/)
  const privateUrl = page.url()
  const oldCookies = (await page.context().cookies()).filter(cookie => cookie.name === 'ohw_member')
  await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL(/\/login$/)
  const old = oldCookies[0]!
  const denied = await page.request.get('/api/v1/sessions', { headers: { cookie: old.name + '=' + old.value } })
  expect(denied.status()).toBe(401)
  await memberLogin(page, 'bob'); await page.goto(privateUrl)
  await expect(page.getByRole('alert')).toContainText('会话不存在或不可访问')
  await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeHidden()
})

test('health failure and retry show current availability instead of stale online status', async ({ page }) => {
  await page.route('**/health', route => route.abort()); await page.goto('/login')
  await expect(page.getByText('服务连接失败')).toBeVisible()
  await expect(page.getByText('工作台服务在线')).toBeHidden()
  await page.unroute('**/health'); await page.getByRole('button', { name: '重新检查服务' }).click()
  await expect(page.getByText('工作台服务在线')).toBeVisible()
})

test('built member/admin programs both support login, saved data and deep-link refresh', async ({ page }) => {
  await memberLogin(page, 'alice', 'http://127.0.0.1:4311')
  await page.getByRole('button', { name: '新建会话', exact: true }).click(); await expect(page).toHaveURL(/session=/)
  await page.reload(); await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  expect((await page.request.get('http://127.0.0.1:4311/admin/setup')).status()).toBe(404)
  await adminLogin(page, 'http://127.0.0.1:4313')
  await page.reload(); await expect(page.getByRole('heading', { name: '让工作台准备就绪' })).toBeVisible()
  expect((await page.request.get('http://127.0.0.1:4313/workspace')).status()).toBe(404)
})

test('development servers deny private data and the other application source tree', async ({ request }) => {
  for (const [base, paths] of [
    ['http://127.0.0.1:5174', ['test/.runtime/R02/dev-canary.txt', 'apps/admin/src/SetupView.vue', 'scripts/provision.ts']],
    ['http://127.0.0.1:5176', ['test/.runtime/R02/dev-canary.txt', 'apps/web/src/views/WorkbenchView.vue']],
  ] as const) {
    for (const path of paths) {
      const url = base + '/@fs/' + resolve(path).replaceAll('\\\\', '/')
      const response = await request.get(url)
      expect(response.status()).toBe(403)
      expect(await response.text()).not.toContain('R02-private-development-canary')
    }
  }
})
