# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: workbench.spec.ts >> phone navigation and resource drawers open and close without horizontal overflow
- Location: test\e2e\workbench.spec.ts:71:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('dialog', { name: '会话导航' })
Expected: visible
Timeout: 7000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('dialog', { name: '会话导航' }) with timeout 7000ms
  - waiting for getByRole('dialog', { name: '会话导航' })

```

```yaml
- link "跳到主要内容":
  - /url: "#main-content"
- main:
  - button "打开会话导航"
  - text: 工作台/新对话
  - button "打开文件与任务"
  - status: 工作台预览 · 未登录 · 未连接真实 Codex
  - tablist "回显视图":
    - tab "原生回显" [selected]
    - tab "日志回显"
  - tabpanel "原生回显":
    - text: 留出空间，开始创造
    - heading "把想法，推进一步。" [level=1]
    - paragraph: 一个对话，一处工作区。 从这里开始你的下一件事。
    - heading "构建与改进" [level=2]
    - paragraph: 围绕项目探索、实现与验证
    - heading "整理与创作" [level=2]
    - paragraph: 让材料与思路更清楚
    - text: 还没有会话 · 消息服务尚未接通
  - text: 消息
  - textbox "消息" [disabled]:
    - /placeholder: 登录并连接后，即可在此描述任务…
  - button "附件尚未接通" [disabled]
  - button "模型待连接" [disabled]
  - button "发送尚未接通" [disabled]
  - text: 执行模式待验证 发送、附件与任务均尚未接通 工作台服务在线
  - button "重新检查服务"
- button "切换深色主题"
- dialog:
  - text: 会话导航
  - button "Close"
  - link "O h OpenHarnessWeb":
    - /url: /workspace
  - button "新建会话" [disabled]:  新建会话
  - button "搜索会话 ⌘ K" [disabled]
  - text: 会话 0
  - paragraph: 还没有会话
  - text: 登录功能接通后， 你的对话会保存在这里。
  - link "管理界面预览":
    - /url: /admin/setup
  - link "界面预览 未登录 · 退出预览":
    - /url: /login
    - strong: 界面预览
    - text: 未登录 · 退出预览
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test'
  2   | import { mkdir } from 'node:fs/promises'
  3   | import { resolve } from 'node:path'
  4   | 
  5   | const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
  6   | const evidence = resolve(`test/evidence/${date}/R01`)
  7   | async function capture(page: import('@playwright/test').Page, name: string) {
  8   |   await mkdir(evidence, { recursive: true })
  9   |   await page.screenshot({ path: resolve(evidence, `${name}.png`), fullPage: true })
  10  | }
  11  | async function preview(page: import('@playwright/test').Page) {
  12  |   await page.goto('/workspace')
  13  |   await expect(page).toHaveURL(/\/login$/)
  14  |   await page.getByRole('button', { name: '预览工作台', exact: true }).click()
  15  |   await expect(page).toHaveURL(/\/workspace$/)
  16  | }
  17  | 
  18  | test('unauthenticated deep links go to login and real health loads through Vite proxy', async ({ page }) => {
  19  |   await page.goto('/admin/setup')
  20  |   await expect(page).toHaveURL(/\/login$/)
  21  |   await expect(page.getByRole('heading', { name: '登录工作台' })).toBeVisible()
  22  |   await expect(page.getByLabel('用户名')).toBeDisabled()
  23  |   await expect(page.getByRole('button', { name: '登录尚未接通' })).toBeDisabled()
  24  |   await expect(page.getByText('工作台服务在线')).toBeVisible()
  25  |   expect((await (await page.request.get('/health')).json()).service).toBe('open-harness-web')
  26  |   await capture(page, 'login-desktop')
  27  | })
  28  | 
  29  | test('desktop three-column workbench, explicit unavailable controls, and independent view shells', async ({ page }) => {
  30  |   await page.setViewportSize({ width: 1440, height: 960 })
  31  |   const errors: string[] = []
  32  |   page.on('pageerror', error => errors.push(error.message))
  33  |   await preview(page)
  34  |   await expect(page.getByLabel('会话导航', { exact: true })).toBeVisible()
  35  |   await expect(page.getByLabel('文件与任务面板')).toBeVisible()
  36  |   await expect(page.getByText('工作台预览 · 未登录 · 未连接真实 Codex')).toBeVisible()
  37  |   await expect(page.getByRole('button', { name: '新建会话', exact: true })).toBeDisabled()
  38  |   await expect(page.getByLabel('消息', { exact: true })).toBeDisabled()
  39  |   await expect(page.getByRole('button', { name: '发送尚未接通' })).toBeDisabled()
  40  |   await expect(page.getByRole('heading', { name: '把想法，推进一步。' })).toBeVisible()
  41  |   await capture(page, 'workbench-desktop')
  42  |   await page.getByRole('tab', { name: '日志回显' }).click()
  43  |   await expect(page.getByRole('heading', { name: '暂无日志' })).toBeVisible()
  44  |   await page.getByRole('tab', { name: '原生回显' }).click()
  45  |   await page.getByRole('tab', { name: /任务/ }).click()
  46  |   await expect(page.getByText('任务队列', { exact: true })).toBeVisible()
  47  |   await page.reload()
  48  |   await expect(page).toHaveURL(/\/workspace$/)
  49  |   await expect(page.getByRole('heading', { name: '把想法，推进一步。' })).toBeVisible()
  50  |   expect(errors).toEqual([])
  51  | })
  52  | 
  53  | test('theme changes and persists; initialization draft never pretends to save', async ({ page }) => {
  54  |   await page.setViewportSize({ width: 1440, height: 960 })
  55  |   await preview(page)
  56  |   await page.getByRole('button', { name: '切换深色主题' }).click()
  57  |   await expect(page.locator('html')).toHaveClass(/dark/)
  58  |   await capture(page, 'workbench-dark')
  59  |   await page.reload()
  60  |   await expect(page.locator('html')).toHaveClass(/dark/)
  61  |   await page.getByRole('link', { name: /管理界面预览/ }).click()
  62  |   await expect(page).toHaveURL(/\/admin\/setup$/)
  63  |   await page.getByLabel(/App Server 客户端名称/).fill('family-workbench')
  64  |   await expect(page.getByRole('button', { name: '保存尚未接通' })).toBeDisabled()
  65  |   await expect(page.getByText('PENDING_VERIFICATION', { exact: true })).toBeVisible()
  66  |   await page.reload()
  67  |   await expect(page.getByLabel(/App Server 客户端名称/)).toHaveValue('')
  68  |   await capture(page, 'admin-setup')
  69  | })
  70  | 
  71  | test('phone navigation and resource drawers open and close without horizontal overflow', async ({ page }) => {
  72  |   await page.setViewportSize({ width: 390, height: 844 })
  73  |   await preview(page)
  74  |   await expect(page.locator('.desktop-sidebar')).toBeHidden()
  75  |   await capture(page, 'workbench-mobile')
  76  |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  77  |   await page.getByRole('button', { name: '打开会话导航' }).click()
  78  |   const navigation = page.getByRole('dialog', { name: '会话导航' })
> 79  |   await expect(navigation).toBeVisible()
      |                            ^ Error: expect(locator).toBeVisible() failed
  80  |   await expect(navigation.getByText('还没有会话')).toBeVisible()
  81  |   await capture(page, 'mobile-navigation')
  82  |   await page.keyboard.press('Escape')
  83  |   await expect(navigation).toBeHidden()
  84  |   await page.getByRole('button', { name: '打开文件与任务' }).click()
  85  |   const resources = page.getByRole('dialog', { name: '文件与任务' })
  86  |   await expect(resources).toBeVisible()
  87  |   await resources.getByRole('tab', { name: /任务/ }).click()
  88  |   await expect(resources.getByText('任务队列', { exact: true })).toBeVisible()
  89  |   await capture(page, 'mobile-tasks')
  90  |   await page.keyboard.press('Escape')
  91  |   await expect(resources).toBeHidden()
  92  | })
  93  | 
  94  | test('exiting layout preview restores route guard and API still rejects forged access', async ({ page }) => {
  95  |   await preview(page)
  96  |   await page.getByRole('link', { name: /界面预览.*退出预览/ }).click()
  97  |   await expect(page).toHaveURL(/\/login$/)
  98  |   await page.goto('/workspace')
  99  |   await expect(page).toHaveURL(/\/login$/)
  100 |   const response = await page.request.get('/api/v1/admin/users', { headers: { cookie: 'session=forged' } })
  101 |   expect(response.status()).toBe(401)
  102 | })
  103 | 
  104 | test('failed health shows offline and a real retry recovers', async ({ page }) => {
  105 |   await page.route('**/health', route => route.abort())
  106 |   await page.goto('/login')
  107 |   await expect(page.getByText('服务连接失败')).toBeVisible()
  108 |   await expect(page.getByText('工作台服务在线')).toBeHidden()
  109 |   await page.unroute('**/health')
  110 |   await page.getByRole('button', { name: '重新检查服务' }).click()
  111 |   await expect(page.getByText('工作台服务在线')).toBeVisible()
  112 | })
  113 | 
  114 | test('built production routes refresh, but cannot activate layout preview or bypass auth', async ({ page }) => {
  115 |   await page.goto('http://127.0.0.1:4311/admin/setup')
  116 |   await expect(page).toHaveURL('http://127.0.0.1:4311/login')
  117 |   await expect(page.getByRole('button', { name: '预览工作台', exact: true })).toBeHidden()
  118 |   await page.evaluate(() => sessionStorage.setItem('ohw:layout-preview', '1'))
  119 |   await page.goto('http://127.0.0.1:4311/workspace')
  120 |   await expect(page).toHaveURL('http://127.0.0.1:4311/login')
  121 |   await page.reload()
  122 |   await expect(page.getByRole('heading', { name: '登录工作台' })).toBeVisible()
  123 |   expect((await page.request.get('http://127.0.0.1:4311/api/v1/sessions')).status()).toBe(401)
  124 | })
  125 | 
```