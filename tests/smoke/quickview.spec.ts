// Smoke — «Швидкий перегляд» from a product card (desktop; components/ProductCard/QuickView + useQuickView): the eye
// opens the window with the product's title and price, «Більше» raises the quantity, «У кошик» adds that many and
// the cart drawer opens with the line at that quantity.
import { expect, isPhone, needsDefaultCard, test } from './fixtures'

test('quick view: open from a card, quantity, add to cart', async ({ page }) => {
  test.skip(isPhone(page), 'the eye button is desktop only')
  needsDefaultCard()
  await page.goto('/shop')
  const eye = page.getByRole('button', { name: /^Швидкий перегляд: / }).first()
  const title = (await eye.getAttribute('aria-label'))!.replace(/^Швидкий перегляд: /, '')
  await eye.hover()
  await eye.click()
  const win = page.getByRole('dialog', { name: title })
  await expect(win.getByRole('heading', { name: title })).toBeVisible()
  await expect(win.getByText(/₴/).first()).toBeVisible()
  const buy = win.getByRole('button', { name: 'У кошик', exact: true })
  await expect(buy).toBeEnabled()
  const more = win.getByRole('button', { name: 'Більше' })
  const two = await more.isEnabled()
  if (two) await more.click()
  await buy.click()
  const drawer = page.getByRole('dialog', { name: /^Кошик \(\d+\)/ })
  await expect(drawer).toBeVisible({ timeout: 10_000 })
  await expect(
    drawer
      .getByRole('list', { name: 'Товари в кошику' })
      .getByRole('group', { name: `Кількість: ${two ? 2 : 1}` }),
  ).toBeVisible()
})
