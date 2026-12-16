// Smoke — «Нове замовлення» in the admin (components/admin/NewOrder): the test admin opens /admin/orders/new, types
// the buyer, finds a product by name and adds it (a line with its sum), the server prices the goods («До сплати»
// follows the quantity), and «Створити замовлення» without delivery answers with the field errors — no order is made.
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('admin: a manual order is priced by the server and checked before it is made', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/orders/new')
  await expect(page.getByRole('heading', { level: 2, name: 'Покупець' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Телефон' }).fill('+380 67 000 00 01')
  await page.getByRole('textbox', { name: 'Ім’я та прізвище' }).fill('Смоук Ручне Замовлення')

  // A product by name: the first suggestion becomes a line
  await page.getByPlaceholder('Назва або артикул товару…').fill('олаген')
  const option = page.getByRole('option').first()
  await expect(option).toBeVisible()
  await option.click()
  await expect(page.locator('.no-lines li')).toHaveCount(1)

  // The server's sum, then one more piece: the sum grows
  const total = page.locator('.no-summary__total dd')
  await expect(total).not.toHaveAttribute('aria-busy', 'true')
  await expect(total).toContainText('₴')
  const money = async () =>
    Number((await total.innerText()).replace(/[^\d,]/g, '').replace(',', '.'))
  const one = await money()
  expect(one).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Більше' }).first().click()
  await expect.poll(money).toBeGreaterThan(one)

  // No delivery yet: «Створити» answers with the field errors and the order stays unmade
  await page.getByRole('button', { name: 'Створити замовлення' }).click()
  await expect(page.locator('.no-field__error[role=alert]').first()).toBeVisible()
  await expect(page.getByText(/Замовлення №\d+ створено/)).toHaveCount(0)
})
