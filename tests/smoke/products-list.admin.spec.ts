// Smoke — the products list as a work table (components/admin/ProductsList): the test admin opens
// /admin/collections/products, switches to the «Чернетки» tab and back, finds a simple product by its SKU and changes
// its price right in the row (Enter → «Збережено», the new price is there after a reload), then puts the old price
// back the same way so the other tests see the smoke DB's prices. Uses the smoke DB copy (tests/smoke/prepare.ts).
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

const money = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.'))

test('admin: the products list filters, finds by SKU and saves a price typed in the row', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/collections/products')
  await expect(page.getByRole('heading', { level: 1, name: 'Товари' })).toBeVisible()
  await expect(page.getByRole('link', { name: /\+ Додати товар/ })).toBeVisible()

  // A tab: the address and the marked tab follow
  const tabs = page.getByRole('navigation', { name: 'Добірки товарів' })
  await tabs.getByRole('link', { name: /^Чернетки/ }).click()
  await page.waitForURL(/tab=drafts/)
  await expect(tabs.getByRole('link', { name: /^Чернетки/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await tabs.getByRole('link', { name: /^Усі/ }).click()
  await page.waitForURL((u) => !u.search.includes('tab='))

  // A simple product with a SKU (its row has a price box)
  const row = page
    .locator('tbody tr')
    .filter({ has: page.getByRole('textbox', { name: /^Ціна «/ }) })
    .filter({ hasText: /арт\. / })
    .first()
  await expect(row).toBeVisible()
  const sku = ((await row.locator('small').first().innerText()).match(/арт\. (\S+)/) ?? [])[1]
  expect(sku).toBeTruthy()
  const title = (await row.locator('.products-list__title').innerText()).trim()

  // Search by SKU: the product is in the list
  const search = page.getByRole('searchbox', { name: 'Пошук товарів' })
  await search.fill(sku!)
  await search.press('Enter')
  await page.waitForURL(/[?&]q=/)
  const found = page.locator('tbody tr').filter({ hasText: title }).first()
  await expect(found).toBeVisible()

  // The price typed in the row: Enter saves it
  const price = found.getByRole('textbox', { name: /^Ціна «/ })
  const before = await price.inputValue()
  const next = String(Math.round(money(before)) + 1)
  await price.fill(next)
  await price.press('Enter')
  await expect(found.getByText('Збережено').first()).toBeVisible()
  await page.reload()
  const again = page
    .locator('tbody tr')
    .filter({ hasText: title })
    .first()
    .getByRole('textbox', { name: /^Ціна «/ })
  await expect(again).toHaveValue(next)

  // The old price back
  await again.fill(before)
  await again.press('Enter')
  await expect(
    page.locator('tbody tr').filter({ hasText: title }).first().getByText('Збережено'),
  ).toBeVisible()
})
