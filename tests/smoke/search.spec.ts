// Smoke 3 — search (desktop): typing in the header's search shows products and categories, Enter opens /search.
import { expect, test } from './fixtures'

test('search shows results', async ({ page }) => {
  await page.goto('/blog')
  const box = page.getByRole('combobox', { name: 'Пошук товарів' })
  await box.click()
  await box.pressSequentially('колаген', { delay: 40 })
  const panel = page.getByRole('region', { name: 'Пошук' })
  await expect(panel.getByRole('region', { name: /^Товари · \d+/ })).toBeVisible()
  await expect(panel.getByRole('link', { name: /Collagen Active/ })).toBeVisible()

  await box.press('Enter')
  await expect(page).toHaveURL(/\/search\?q=/)
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: /Collagen Active/ })
      .first(),
  ).toBeVisible()
})
