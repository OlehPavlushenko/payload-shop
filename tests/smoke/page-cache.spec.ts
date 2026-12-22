// Smoke — ready catalogue pages (lib/pageCache, desktop): the second visit to /shop comes from memory (X-Page-Cache:
// HIT), also with an ad tag in the address and without hydration errors; the first filter click keeps the page
// (the same DOM node, no reload); filtered pages are never kept; a product saved in the admin shows at once.
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('catalogue: the ready page, then a filter on it', async ({ page, consoleErrors }) => {
  await page.goto('/shop')
  const res = await page.goto('/shop?utm_source=smoke')
  expect(res?.headers()['x-page-cache']).toBe('HIT')
  const filters = page.getByRole('complementary', { name: 'Фільтри' })
  await expect(filters).toBeVisible()
  await page.locator('#catalog').evaluate((el) => el.setAttribute('data-kept', '1'))
  await filters.getByRole('button', { name: /Biox/ }).click()
  await expect(page).toHaveURL(/brand=/)
  await expect(page.locator('#catalog[data-kept]')).toBeVisible()
  const filtered = await page.reload()
  expect(filtered?.headers()['x-page-cache']).toBeUndefined()
  expect(consoleErrors.filter((e) => /hydrat|#4\d\d/i.test(e))).toEqual([])
})

test('catalogue: a change in the admin shows at once', async ({ page }) => {
  await page.goto('/shop')
  const href = await page
    .getByRole('main')
    .getByRole('article')
    .first()
    .locator('a[href^="/products/"]')
    .first()
    .getAttribute('href')
  const slug = href!.split('/')[2].split('?')[0]
  await page.request.post('/api/users/login', { data: SMOKE_ADMIN })
  const found = await page.request.get(`/api/products?where[slug][equals]=${slug}&depth=0&limit=1`)
  const { id, title } = (await found.json()).docs[0] as { id: number; title: string }
  const save = async (t: string) => {
    const r = await page.request.patch(`/api/products/${id}?depth=0`, { data: { title: t } })
    expect(r.ok()).toBe(true)
  }
  const changed = `${title} — смоук`
  try {
    await save(changed)
    await page.goto('/shop')
    await expect(page.getByRole('main').getByText(changed).first()).toBeVisible()
  } finally {
    await save(title)
  }
  await page.goto('/shop')
  await expect(page.getByRole('main').getByText(changed)).toHaveCount(0)
})
