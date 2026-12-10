// Smoke — the top loading bar (components/NavProgress): with a slow server answer for the next page (Next's RSC
// request delayed, prefetches dropped so the click must ask the server) the bar shows while the buyer waits, the
// product page opens, and the bar goes away. A click that doesn't navigate (the compare / cart buttons) is not tested here.
import { expect, test } from './fixtures'

test('loading bar shows while the next page is on its way', async ({ page }) => {
  await page.route('**/*', async (route) => {
    const h = route.request().headers()
    if (h['rsc'] === '1' && h['next-router-prefetch']) return route.abort()
    if (h['rsc'] === '1') await new Promise((r) => setTimeout(r, 2500))
    return route.continue()
  })
  await page.goto('/catalog/zdorov-ya')
  const bar = page.locator('[data-nav-progress]')
  await expect(bar).toHaveAttribute('data-nav-progress', 'idle')

  await page.locator('main a[href^="/products/"]').first().click()
  await expect(bar).toHaveAttribute('data-nav-progress', 'loading', { timeout: 2000 })
  await expect(page).toHaveURL(/\/products\//, { timeout: 15_000 })
  await expect(bar).toHaveAttribute('data-nav-progress', 'idle', { timeout: 5000 })
})
