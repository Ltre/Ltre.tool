import { test, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replaceAll('-', '')
const evidence = resolve(`test/evidence/${date}/R01`)
async function capture(page: import('@playwright/test').Page, name: string) {
  await mkdir(evidence, { recursive: true })
  await page.screenshot({ path: resolve(evidence, `${name}.png`), fullPage: true })
}
async function preview(page: import('@playwright/test').Page) {
  await page.goto('/workspace')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('button', { name: '预览工作台', exact: true }).click()
  await expect(page).toHaveURL(/\/workspace$/)
}

test('unauthenticated deep links go to login and real health loads through Vite proxy', async ({ page }) => {
  await page.goto('/admin/setup')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: '登录工作台' })).toBeVisible()
  await expect(page.getByLabel('用户名')).toBeDisabled()
  await expect(page.getByRole('button', { name: '登录尚未接通' })).toBeDisabled()
  await expect(page.getByText('工作台服务在线')).toBeVisible()
  expect((await (await page.request.get('/health')).json()).service).toBe('open-harness-web')
  await capture(page, 'login-desktop')
})

test('desktop three-column workbench, explicit unavailable controls, and independent view shells', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await preview(page)
  await expect(page.getByLabel('会话导航', { exact: true })).toBeVisible()
  await expect(page.getByLabel('文件与任务面板')).toBeVisible()
  await expect(page.getByText('工作台预览 · 未登录 · 未连接真实 Codex')).toBeVisible()
  await expect(page.getByRole('button', { name: '新建会话', exact: true })).toBeDisabled()
  await expect(page.getByLabel('消息', { exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: '发送尚未接通' })).toBeDisabled()
  await expect(page.getByRole('heading', { name: '把想法，推进一步。' })).toBeVisible()
  await capture(page, 'workbench-desktop')
  await page.getByRole('tab', { name: '日志回显' }).click()
  await expect(page.getByRole('heading', { name: '暂无日志' })).toBeVisible()
  await page.getByRole('tab', { name: '原生回显' }).click()
  await page.getByRole('tab', { name: /任务/ }).click()
  await expect(page.getByText('任务队列', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(/\/workspace$/)
  await expect(page.getByRole('heading', { name: '把想法，推进一步。' })).toBeVisible()
  expect(errors).toEqual([])
})

test('theme changes and persists; initialization draft never pretends to save', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  await preview(page)
  await page.getByRole('button', { name: '切换深色主题' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await capture(page, 'workbench-dark')
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('link', { name: /管理界面预览/ }).click()
  await expect(page).toHaveURL(/\/admin\/setup$/)
  await page.getByLabel(/App Server 客户端名称/).fill('family-workbench')
  await expect(page.getByRole('button', { name: '保存尚未接通' })).toBeDisabled()
  await expect(page.getByText('PENDING_VERIFICATION', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel(/App Server 客户端名称/)).toHaveValue('')
  await capture(page, 'admin-setup')
})

test('phone navigation and resource drawers open and close without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await preview(page)
  await expect(page.locator('.desktop-sidebar')).toBeHidden()
  await capture(page, 'workbench-mobile')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '打开会话导航' }).click()
  const navigation = page.getByRole('dialog', { name: '会话导航' })
  await expect(navigation).toBeVisible()
  await expect(navigation.getByText('还没有会话')).toBeVisible()
  await capture(page, 'mobile-navigation')
  await page.keyboard.press('Escape')
  await expect(navigation).toBeHidden()
  await page.getByRole('button', { name: '打开文件与任务' }).click()
  const resources = page.getByRole('dialog', { name: '文件与任务' })
  await expect(resources).toBeVisible()
  await resources.getByRole('tab', { name: /任务/ }).click()
  await expect(resources.getByText('任务队列', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => {
    const ids = Array.from(document.querySelectorAll('[id]')).map(element => element.id)
    return new Set(ids).size === ids.length
  })).toBe(true)
  await capture(page, 'mobile-tasks')
  await page.keyboard.press('Escape')
  await expect(resources).toBeHidden()
})

test('exiting layout preview restores route guard and API still rejects forged access', async ({ page }) => {
  await preview(page)
  await page.getByRole('link', { name: /界面预览.*退出预览/ }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/workspace')
  await expect(page).toHaveURL(/\/login$/)
  const response = await page.request.get('/api/v1/admin/users', { headers: { cookie: 'session=forged' } })
  expect(response.status()).toBe(401)
})

test('failed health shows offline and a real retry recovers', async ({ page }) => {
  await page.route('**/health', route => route.abort())
  await page.goto('/login')
  await expect(page.getByText('服务连接失败')).toBeVisible()
  await expect(page.getByText('工作台服务在线')).toBeHidden()
  await page.unroute('**/health')
  await page.getByRole('button', { name: '重新检查服务' }).click()
  await expect(page.getByText('工作台服务在线')).toBeVisible()
})

test('built production routes refresh, but cannot activate layout preview or bypass auth', async ({ page }) => {
  await page.goto('http://127.0.0.1:4311/admin/setup')
  await expect(page).toHaveURL('http://127.0.0.1:4311/login')
  await expect(page.getByRole('button', { name: '预览工作台', exact: true })).toBeHidden()
  await page.evaluate(() => sessionStorage.setItem('ohw:layout-preview', '1'))
  await page.goto('http://127.0.0.1:4311/workspace')
  await expect(page).toHaveURL('http://127.0.0.1:4311/login')
  await page.reload()
  await expect(page.getByRole('heading', { name: '登录工作台' })).toBeVisible()
  expect((await page.request.get('http://127.0.0.1:4311/api/v1/sessions')).status()).toBe(401)
})
