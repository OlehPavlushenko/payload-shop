// Smoke — the admin's quick search (components/admin/CommandPalette, GET /next/admin-search): the test admin presses
// Ctrl+K (⌘K on a Mac), types the number of the received order tests/smoke/prepare.ts made («№» in front, as a
// manager would copy it), the order shows up under «Замовлення» and Enter opens it; Esc closes the window. A search
// nobody may see without signing in answers 401.
import { readFileSync } from 'node:fs'

import { SMOKE_ADMIN, SMOKE_REORDER } from './env'
import { expect, test } from './fixtures'

test('admin: Ctrl+K finds an order by its number and Enter opens it', async ({ page }) => {
  const { number } = JSON.parse(readFileSync(SMOKE_REORDER.file, 'utf8')) as { number: number }
  expect(number).toBeGreaterThan(0)

  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  // Opens on the keys, shows the actions before anything is typed, closes on Esc
  await page.keyboard.press('ControlOrMeta+k')
  const box = page.getByRole('combobox', { name: 'Пошук в адмінці' })
  await expect(box).toBeFocused()
  await expect(page.getByRole('option', { name: /Нове замовлення/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()

  // The order by «№<number>»: first under «Замовлення», Enter opens its page
  await page.keyboard.press('ControlOrMeta+k')
  await box.fill(`№${number}`)
  const order = page
    .getByRole('group', { name: 'Замовлення' })
    .getByRole('option', { name: new RegExp(`№${number}\\b`) })
  await expect(order).toBeVisible()
  await expect(page.locator('#cp-list')).not.toHaveAttribute('aria-busy', 'true')
  await box.press('Enter')
  await page.waitForURL(/\/admin\/collections\/orders\/\d+/)
  await expect(box).toBeHidden()
})

test('the quick search answers only staff', async ({ request }) => {
  const res = await request.get('/next/admin-search?q=1001')
  expect(res.status()).toBe(401)
})
