// Smoke 4 — product page (desktop and phone): title, price, «У кошик» → the cart drawer (desktop) or the bottom
// panel «Додано в кошик» (phone) shows the product.
import { expect, test } from './fixtures'
import { addProductToCart, PRODUCT } from './shop'

test('product: title, price, add to cart', async ({ page }) => {
  await page.goto(`/products/${PRODUCT.slug}`)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: PRODUCT.title })).toBeVisible()
  await expect(main.getByText(PRODUCT.price).first()).toBeVisible()
  await addProductToCart(page)
})
