// Smoke — the top loading bar (components/NavProgress): with a slow server answer for the next page (Next's RSC
// request delayed, prefetches dropped so the click must ask the server) the bar shows while the buyer waits, the
// product page opens, and the bar goes away. Also a click that waits on a prefetch already on its way (no new request). A click that doesn't navigate is not tested here.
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

// Next sends no new request when the clicked page is already being prefetched: the bar must start from the click
test('loading bar shows when the click waits on a slow prefetch', async ({ page }) => {
  await page.route('**/*', async (route) => {
    const h = route.request().headers()
    if (h['rsc'] === '1') await new Promise((r) => setTimeout(r, 3000))
    return route.continue()
  })
  await page.goto('/catalog/zdorov-ya')
  const bar = page.locator('[data-nav-progress]')
  const link = page.locator('main a[href^="/products/"]').first()
  await link.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400) // the prefetch of the visible links is on its way (held 3 s)
  await link.click()
  await expect(bar).toHaveAttribute('data-nav-progress', 'loading', { timeout: 2000 })
  await expect(page).toHaveURL(/\/products\//, { timeout: 15_000 })
  await expect(bar).toHaveAttribute('data-nav-progress', 'idle', { timeout: 5000 })
})
