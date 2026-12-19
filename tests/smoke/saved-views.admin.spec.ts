// Smoke — the orders list's filters and «Мої вигляди» (components/admin/OrdersList, ui/ListFilters, ui/SavedViews):
// the test admin picks «Оплата: Накладений платіж» (the address and the Excel link follow), saves the view under a
// name (the admin's own window, no browser prompt), opens the plain list, comes back through the view's chip, then
// forgets the view so the test leaves the admin's preferences as it found them. Uses the smoke DB copy.
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('admin: an orders filter saved as a view opens again with one click', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/collections/orders')
  const pay = page.locator('.list-filter', { hasText: 'Оплата' }).locator('select')
  await pay.selectOption('cod')
  await page.waitForURL(/pay=cod/)
  await expect(page.getByRole('link', { name: /Експорт в Excel/ })).toHaveAttribute(
    'href',
    /pay=cod/,
  )

  await page.getByRole('button', { name: '+ Зберегти вигляд' }).click()
  const dialog = page.getByRole('dialog', { name: 'Зберегти вигляд' })
  await expect(dialog.getByRole('textbox')).toHaveValue('Накладений платіж')
  await dialog.getByRole('textbox').fill('Смоук: наложка')
  await dialog.getByRole('button', { name: 'Зберегти' }).click()
  const views = page.getByRole('group', { name: 'Мої вигляди' })
  await expect(views.getByRole('link', { name: 'Смоук: наложка' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.goto('/admin/collections/orders')
  await expect(pay).toHaveValue('')
  await views.getByRole('link', { name: 'Смоук: наложка' }).click()
  await page.waitForURL(/pay=cod/)
  await expect(pay).toHaveValue('cod')

  await views.getByRole('button', { name: 'Прибрати вигляд «Смоук: наложка»' }).click()
  await expect(views.getByRole('link', { name: 'Смоук: наложка' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '+ Зберегти вигляд' })).toBeVisible()
})
