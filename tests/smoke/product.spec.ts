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

// A sold-out product: «Повідомити про наявність» opens an e-mail field in the same row, «Повідомити» saves the
// wish (POST /next/watch) and the row says «Готово». The product is found through the REST API (stock 0, no variants).
test('sold-out product: notify me by e-mail', async ({ page, request }) => {
  const res = await request.get(
    '/api/products?where[inventory][equals]=0&where[enableVariants][not_equals]=true&limit=1&depth=0&select[slug]=true',
  )
  const slug = ((await res.json()).docs?.[0]?.slug as string | undefined) ?? ''
  test.skip(!slug, 'no sold-out product in the copy')
  await page.goto(`/products/${slug}`)
  const main = page.getByRole('main')
  await expect(main.getByRole('button', { name: 'Закінчився' })).toBeDisabled()
  await main.getByRole('button', { name: 'Повідомити про наявність' }).click()
  await main.getByPlaceholder('Ваш e-mail').fill('smoke-stock@example.com')
  await main.getByRole('button', { name: 'Повідомити', exact: true }).click()
  await expect(
    main.getByRole('status').filter({ hasText: 'Готово — напишемо на smoke-stock@example.com' }),
  ).toBeVisible()
})
