# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: workbench.spec.ts >> real login rejects wrong password, allows retry, and no longer offers unauthenticated preview
- Location: test\e2e\workbench.spec.ts:22:1

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/workspace$/
Received string:  "http://127.0.0.1:5174/login"
Timeout: 8000ms

Call log:
  - Expect "toHaveURL" with timeout 8000ms
    19 × locator resolved to <html lang="zh-CN">…</html>
       - unexpected value "http://127.0.0.1:5174/login"

```

```yaml
- link "跳到主要内容":
  - /url: "#main-content"
- main:
  - link "O h OpenHarnessWeb":
    - /url: /login
  - text: 你的想法，一个工作台。
  - heading "从对话开始， 让事情向前。" [level=1]
  - paragraph: 把会话、文件与任务放在一起。 在熟悉的浏览器里，专注于下一步。
  - text: 独立会话 工作区 任务 OpenHarnessWeb · 家庭 AI 工作台 欢迎回来
  - heading "登录工作台" [level=2]
  - paragraph: 使用你的 Web 账号继续。
  - text: 用户名
  - textbox "用户名": alice
  - text: 密码
  - textbox "密码"
  - button "登录":  登录
  - alert: "Failed to fetch dynamically imported module: http://127.0.0.1:5174/src/views/WorkbenchView.vue"
  - paragraph: 登录后可保存会话。消息、文件与真实 Codex 尚未接通。
  - text: 工作台服务在线
  - button "重新检查服务"
- button "切换深色主题"
```

# Test source

```ts
  1   | import { test, expect, type Page } from '@playwright/test'
  2   | import { mkdir } from 'node:fs/promises'
  3   | import { resolve } from 'node:path'
  4   | import { fixturePassword } from '../fixtures/identities.js'
  5   | const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
  6   | const evidence = resolve(`test/evidence/${date}/R02`)
  7   | async function capture(page: Page, name: string) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: resolve(evidence, name + '.png'), fullPage: true }) }
  8   | async function memberLogin(page: Page, username = 'alice', base = 'http://127.0.0.1:5174') {
  9   |   await page.goto(base + '/workspace'); await expect(page).toHaveURL(base + '/login')
  10  |   await page.getByLabel('用户名', { exact: true }).fill(username)
  11  |   await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  12  |   await page.getByRole('button', { name: '登录', exact: true }).click()
  13  |   await expect(page).toHaveURL(base + '/workspace')
  14  | }
  15  | async function adminLogin(page: Page, base = 'http://127.0.0.1:5176') {
  16  |   await page.goto(base + '/setup'); await expect(page).toHaveURL(base + '/login')
  17  |   await page.getByLabel('管理员用户名').fill('maintainer'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  18  |   await page.getByRole('button', { name: '登录管理后台' }).click()
  19  |   await expect(page).toHaveURL(base + '/setup')
  20  | }
  21  | 
  22  | test('real login rejects wrong password, allows retry, and no longer offers unauthenticated preview', async ({ page }) => {
  23  |   await page.goto('/workspace'); await expect(page).toHaveURL(/\/login$/)
  24  |   await expect(page.getByText('工作台服务在线')).toBeVisible()
  25  |   await expect(page.getByRole('button', { name: '预览工作台', exact: true })).toBeHidden()
  26  |   await page.getByLabel('用户名', { exact: true }).fill('alice'); await page.getByLabel('密码', { exact: true }).fill('incorrect-password')
  27  |   await page.getByRole('button', { name: '登录', exact: true }).click()
  28  |   await expect(page.getByRole('alert')).toContainText('用户名或密码不正确')
  29  |   await expect(page.getByLabel('密码', { exact: true })).toBeEnabled()
  30  |   await expect(page.getByLabel('密码', { exact: true })).toHaveValue('')
  31  |   await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  32  |   await page.getByRole('button', { name: '登录', exact: true }).click()
> 33  |   await expect(page).toHaveURL(/\/workspace$/)
      |                      ^ Error: expect(page).toHaveURL(expected) failed
  34  |   await expect(page.getByRole('link', { name: /管理界面预览/ })).toBeHidden()
  35  | })
  36  | 
  37  | test('desktop creates two persistent sessions, opens them and keeps selection after refresh and fresh login', async ({ page }) => {
  38  |   await page.setViewportSize({ width: 1440, height: 960 })
  39  |   const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  40  |   await memberLogin(page)
  41  |   const entries = page.getByRole('navigation', { name: '已保存会话' }).getByRole('link')
  42  |   const before = await entries.count()
  43  |   const ids: string[] = []
  44  |   for (let i = 0; i < 2; i++) {
  45  |     await page.getByRole('button', { name: '新建会话', exact: true }).click()
  46  |     await expect(page).toHaveURL(/session=/)
  47  |     await expect(entries).toHaveCount(before + i + 1)
  48  |     ids.push(new URL(page.url()).searchParams.get('session')!)
  49  |   }
  50  |   expect(ids[0]).not.toBe(ids[1])
  51  |   await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  52  |   await expect(page.getByRole('button', { name: '发送尚未接通' })).toBeDisabled()
  53  |   await page.reload(); await expect(entries).toHaveCount(before + 2)
  54  |   expect(new URL(page.url()).searchParams.get('session')).toBe(ids[1])
  55  |   await capture(page, 'member-sessions-desktop')
  56  |   await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL(/\/login$/)
  57  |   await memberLogin(page); await expect(entries).toHaveCount(before + 2)
  58  |   await entries.filter({ has: page.locator('small', { hasText: '待连接 Codex' }) }).first().click()
  59  |   await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  60  |   expect(errors).toEqual([])
  61  | })
  62  | 
  63  | test('theme and original empty views remain usable without pretending native/log/file services are connected', async ({ page }) => {
  64  |   await page.setViewportSize({ width: 1440, height: 960 }); await memberLogin(page)
  65  |   await page.getByRole('tab', { name: '日志回显' }).click()
  66  |   await expect(page.getByRole('heading', { name: '暂无日志' })).toBeVisible()
  67  |   await page.getByRole('tab', { name: '原生回显' }).click()
  68  |   await page.getByRole('button', { name: '切换深色主题' }).click(); await expect(page.locator('html')).toHaveClass(/dark/)
  69  |   await page.reload(); await expect(page.locator('html')).toHaveClass(/dark/)
  70  |   await capture(page, 'member-dark')
  71  | })
  72  | 
  73  | test('phone session navigation and file/task drawers work with real saved sessions and no overflow', async ({ page }) => {
  74  |   await page.setViewportSize({ width: 390, height: 844 }); await memberLogin(page, 'bob')
  75  |   await page.getByRole('button', { name: '打开会话导航' }).click()
  76  |   const nav = page.getByRole('dialog', { name: '会话导航', exact: true }); await expect(nav).toBeVisible()
  77  |   await nav.getByRole('button', { name: '新建会话', exact: true }).click()
  78  |   await expect(nav).toBeHidden()
  79  |   await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
  80  |   await capture(page, 'member-mobile')
  81  |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  82  |   await page.getByRole('button', { name: '打开文件与任务' }).click()
  83  |   const resources = page.getByRole('dialog', { name: '文件与任务', exact: true }); await expect(resources).toBeVisible()
  84  |   await resources.getByRole('tab', { name: /任务/ }).click()
  85  |   await expect(resources.getByText('任务队列', { exact: true })).toBeVisible()
  86  |   await capture(page, 'member-mobile-tasks'); await page.keyboard.press('Escape'); await expect(resources).toBeHidden()
  87  | })
  88  | 
  89  | test('admin is a separate application with its own login; member credentials cannot enter it', async ({ page }) => {
  90  |   await page.setViewportSize({ width: 1440, height: 960 }); await memberLogin(page)
  91  |   await page.goto('http://127.0.0.1:5176/setup'); await expect(page).toHaveURL('http://127.0.0.1:5176/login')
  92  |   await page.getByLabel('管理员用户名').fill('alice'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  93  |   await page.getByRole('button', { name: '登录管理后台' }).click()
  94  |   await expect(page.getByRole('alert')).toContainText('用户名或密码不正确')
  95  |   await page.getByLabel('管理员用户名').fill('maintainer'); await page.getByLabel('密码', { exact: true }).fill(fixturePassword)
  96  |   await page.getByRole('button', { name: '登录管理后台' }).click(); await expect(page).toHaveURL('http://127.0.0.1:5176/setup')
  97  |   await page.getByLabel(/App Server 客户端名称/).fill('family-r02-browser')
  98  |   await page.getByRole('button', { name: '保存客户端名称' }).click()
  99  |   await expect(page.getByRole('status')).toContainText('设置已保存')
  100 |   await page.reload(); await expect(page.getByLabel(/App Server 客户端名称/)).toHaveValue('family-r02-browser')
  101 |   await expect(page.getByText('PENDING_VERIFICATION', { exact: true })).toBeVisible()
  102 |   await capture(page, 'admin-setup-desktop')
  103 |   await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL('http://127.0.0.1:5176/login')
  104 |   await page.goto('http://127.0.0.1:5174/workspace'); await expect(page).toHaveURL('http://127.0.0.1:5174/workspace')
  105 | })
  106 | 
  107 | test('logout invalidates the old cookie and another user cannot open a saved session', async ({ page }) => {
  108 |   await memberLogin(page)
  109 |   await page.getByRole('button', { name: '新建会话', exact: true }).click()
  110 |   await expect(page).toHaveURL(/session=/)
  111 |   const privateUrl = page.url()
  112 |   const oldCookies = (await page.context().cookies()).filter(cookie => cookie.name === 'ohw_member')
  113 |   await page.getByRole('button', { name: '退出登录', exact: true }).click(); await expect(page).toHaveURL(/\/login$/)
  114 |   const old = oldCookies[0]!
  115 |   const denied = await page.request.get('/api/v1/sessions', { headers: { cookie: old.name + '=' + old.value } })
  116 |   expect(denied.status()).toBe(401)
  117 |   await memberLogin(page, 'bob'); await page.goto(privateUrl)
  118 |   await expect(page.getByRole('alert')).toContainText('会话不存在或不可访问')
  119 |   await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeHidden()
  120 | })
  121 | 
  122 | test('health failure and retry show current availability instead of stale online status', async ({ page }) => {
  123 |   await page.route('**/health', route => route.abort()); await page.goto('/login')
  124 |   await expect(page.getByText('服务连接失败')).toBeVisible()
  125 |   await expect(page.getByText('工作台服务在线')).toBeHidden()
  126 |   await page.unroute('**/health'); await page.getByRole('button', { name: '重新检查服务' }).click()
  127 |   await expect(page.getByText('工作台服务在线')).toBeVisible()
  128 | })
  129 | 
  130 | test('built member/admin programs both support login, saved data and deep-link refresh', async ({ page }) => {
  131 |   await memberLogin(page, 'alice', 'http://127.0.0.1:4311')
  132 |   await page.getByRole('button', { name: '新建会话', exact: true }).click(); await expect(page).toHaveURL(/session=/)
  133 |   await page.reload(); await expect(page.getByText('会话已保存 · 等待连接真实 Codex')).toBeVisible()
```