// Smoke 10 — panels close on a link (desktop): a link inside the search panel or the cart drawer that leads to the
// page already open («Показати всі результати» on the same search, the product whose page is open) still closes
// the panel and the page scrolls again (utilities/closeOnLink). Uses ./fixtures, ./shop (addProductToCart).
import { expect, test } from './fixtures'
import { addProductToCart, PRODUCT } from './shop'

test('search panel and cart drawer close on a link to the page already open', async ({ page }) => {
  await page.goto(`/search?q=${encodeURIComponent('колаген')}`)
  const box = page.getByRole('combobox', { name: 'Пошук товарів' })
  await box.click()
  await box.fill('')
  await box.pressSequentially('колаген', { delay: 40 })
  const panel = page.getByRole('region', { name: 'Пошук' })
  await panel.getByRole('link', { name: /Показати всі/ }).click()
  await expect(panel).toBeHidden()

  await page.goto(`/products/${PRODUCT.slug}`)
  const drawer = await addProductToCart(page)
  await drawer
    .getByRole('list', { name: 'Товари в кошику' })
    .getByRole('link', { name: PRODUCT.title })
    .first()
    .click()
  await expect(drawer).toBeHidden()
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked', /.*/)
})
