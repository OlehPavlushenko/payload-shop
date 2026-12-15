// Smoke 2 — catalogue (desktop): /shop lists products; a category lists products, and a filter (a brand in the
// sidebar, then a price chip) changes the address and the number of products; on a phone the filter sheet tells how
// many products a choice leaves before it is applied (a big catalogue asks /next/catalog/facets for that: run the
// suite with FACETS_SERVER_FROM=1 to test that path on the demo).
import { expect, productCount, test } from './fixtures'

test('shop lists products', async ({ page }) => {
  await page.goto('/shop')
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
  expect(await productCount(page)).toBeGreaterThan(0)
})

test('category: a filter changes the URL and the count', async ({ page }) => {
  await page.goto('/catalog/zdorov-ya')
  await expect(page.getByRole('heading', { level: 1, name: 'Здоров’я' })).toBeVisible()
  const all = await productCount(page)
  expect(all).toBeGreaterThan(1)

  const filters = page.getByRole('complementary', { name: 'Фільтри' })
  await filters.getByRole('button', { name: /Biox/ }).click()
  await expect(page).toHaveURL(/\?.+/)
  await expect.poll(() => productCount(page)).toBeLessThan(all)
  const byBrand = await productCount(page)

  const url = page.url()
  await page
    .getByRole('list', { name: 'Швидкі фільтри' })
    .getByRole('button', { name: 'до 300 ₴' })
    .click()
  await expect.poll(() => page.url()).not.toBe(url)
  await expect.poll(() => productCount(page)).toBeLessThan(byBrand)
})

test('phone: the filter sheet counts before applying', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/catalog/zdorov-ya')
  const all = await productCount(page)
  await page.getByRole('button', { name: /^Фільтри/ }).click()
  const sheet = page.getByRole('dialog')
  const show = sheet.getByRole('button', { name: /^Показати \d+/ })
  await expect(show).toHaveText(new RegExp(`^Показати ${all} `))
  await sheet.getByRole('button', { name: /Biox/ }).click()
  await expect(show).not.toHaveText(new RegExp(`^Показати ${all} `))
  const picked = Number((await show.innerText()).replace(/\D/g, ''))
  await show.click()
  await expect(page).toHaveURL(/brand=/)
  await expect.poll(() => productCount(page)).toBe(picked)
})
