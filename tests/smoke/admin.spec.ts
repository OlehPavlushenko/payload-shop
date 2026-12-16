// Smoke 7 — admin (after the desktop checkout): the test admin (exists only in the DB copy, tests/smoke/prepare.ts)
// logs in, finds that order in «Замовлення», opens it: stage «Нове», the Nova Poshta card with «Створити ТТН»
// (not pressed: no real waybills), «Пакувальний лист» prints; «Підтвердити замовлення» moves it to «Підтверджене»;
// «Змінити товари» finds a product by name, then adds one more piece of the first line: the sum grows and the goods
// count follows.
import { readFileSync } from 'node:fs'

import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('admin: the order is listed, opens and is confirmed', async ({ page }) => {
  const number = readFileSync('data/smoke/order-desktop.txt', 'utf8').trim()

  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/collections/orders')
  await expect(page.getByRole('heading', { level: 1, name: 'Замовлення' })).toBeVisible()
  const row = page.getByRole('row', { name: new RegExp(`№${number}\\b`) })
  await expect(row).toContainText('Нове')
  await row.getByRole('link', { name: `№${number}`, exact: true }).click()

  await expect(page.getByRole('heading', { level: 2, name: `Замовлення №${number}` })).toBeVisible()
  const stage = (name: string) => page.getByRole('button', { name: new RegExp(`^\\d ${name} `) })
  await expect(stage('Нове')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Створити ТТН' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Розрахувати вартість' })).toBeVisible()
  // «Пакувальний лист» builds the page in a hidden iframe and prints it (headless: no dialog)
  await page.getByRole('button', { name: 'Пакувальний лист' }).click()
  await expect(
    page
      .frameLocator('iframe[aria-hidden="true"]')
      .last()
      .getByRole('heading', { name: `Пакувальний лист · №${number}` }),
  ).toBeAttached()

  // The panel reloads the page after an action (OrderPanel/useOrderManage): wait for it, or the next goto collides
  const reloaded = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Підтвердити замовлення' }).click()
  await reloaded
  await expect(stage('Підтверджене')).toBeDisabled()

  // «Змінити товари»: one more piece of the first line → the new sum is shown before saving, then the order has it
  const count = async () =>
    Number((await page.locator('.op-card h3 span').first().innerText()).replace(/\D/g, ''))
  const before = await count()
  await page.getByRole('button', { name: 'Змінити товари' }).click()
  const edit = page.getByRole('dialog', { name: 'Змінити товари' })
  await expect(edit.getByText('До сплати')).toBeVisible()
  // Product search answers for what is typed now (useJson + useDebounced), «Нічого не знайшли» for nonsense
  const search = edit.getByRole('searchbox', { name: 'Додати товар' })
  await search.fill('олаген')
  await expect(edit.locator('.op-edit__found .op-refund__title').first()).toContainText(/олаген/i)
  await search.fill('жжжжж')
  await expect(edit.getByText('Нічого не знайшли')).toBeVisible()
  await search.fill('')
  await edit.getByRole('button', { name: 'Більше' }).first().click()
  await expect(edit.getByText(/^\+/)).toBeVisible()
  const saved = page.waitForEvent('load')
  await edit.getByRole('button', { name: 'Зберегти зміни' }).click()
  await saved
  await expect(page.getByRole('heading', { level: 2, name: `Замовлення №${number}` })).toBeVisible()
  await expect.poll(count).toBe(before + 1)

  await page.goto('/admin/collections/orders')
  await expect(page.getByRole('row', { name: new RegExp(`№${number}\\b`) })).toContainText(
    'Підтверджене',
  )
})
