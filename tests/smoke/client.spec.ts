// Smoke — another client's shop (desktop; only in `pnpm test:smoke:clients`): the build really is that client's — the
// pages of the apps it doesn't have answer 404 and nothing in the header or footer links to them, the chat isn't
// offered, and its own product card replaces the default one. Screenshots for a look: data/smoke/shots/<client>-*.png.
import { FEATURES } from '../../src/features/catalog'
import { expect, shop, test } from './fixtures'
import { PRODUCT } from './shop'

test('the client’s own shop: switched-off apps are gone, its card is used', async ({ page }) => {
  const { client, apps, ownCard } = shop()
  test.skip(!client, 'the main client: the other tests cover it')

  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `data/smoke/shots/${client}-home.png` })
  for (const [key, f] of Object.entries(FEATURES)) {
    if (apps.includes(key as keyof typeof FEATURES)) continue
    for (const path of 'paths' in f ? f.paths : []) {
      expect((await page.request.get(path)).status(), path).toBe(404)
      await expect(page.locator(`a[href="${path}"]`), `links to ${path}`).toHaveCount(0)
    }
  }
  if (!apps.includes('chat')) {
    const contact = page.getByRole('button', { name: 'Напишіть нам' })
    if (await contact.isVisible()) {
      await contact.click()
      await expect(page.getByRole('button', { name: 'Написати в чат' })).toHaveCount(0)
    }
  }

  await page.goto('/shop')
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible()
  if (ownCard)
    await expect(page.getByRole('button', { name: /^Швидкий перегляд: / })).toHaveCount(0)
  await page.screenshot({ path: `data/smoke/shots/${client}-shop.png` })
  await page.goto(`/products/${PRODUCT.slug}`)
  await page.screenshot({ path: `data/smoke/shots/${client}-product.png` })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/shop')
  await page.screenshot({ path: `data/smoke/shots/${client}-shop-phone.png` })
})
