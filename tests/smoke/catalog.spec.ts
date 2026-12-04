// Smoke 2 — catalogue (desktop): /shop lists products; a category lists products, and a filter (a brand in the
// sidebar, then a price chip) changes the address and the number of products.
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
  await page.getByRole('list', { name: 'Швидкі фільтри' }).getByRole('button', { name: 'до 300 ₴' }).click()
  await expect.poll(() => page.url()).not.toBe(url)
  await expect.poll(() => productCount(page)).toBeLessThan(byBrand)
})
