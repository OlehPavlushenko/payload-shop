// Smoke 5 — cart drawer (desktop): quantity + and − change the line and the total «Разом»; a press before the saved cart
// has loaded adds to it, never starts a new one (patches/@payloadcms__plugin-ecommerce).
import { expect, test } from './fixtures'
import { addProductToCart } from './shop'

test('cart drawer: quantity +/− updates the total', async ({ page }) => {
  const drawer = await addProductToCart(page)
  const line = drawer.getByRole('list', { name: 'Товари в кошику' }).getByRole('listitem').first()
  const total = drawer.getByRole('definition').last()
  await expect(line.getByRole('group', { name: 'Кількість: 1' })).toBeVisible()
  const one = await total.innerText()

  await line.getByRole('button', { name: 'Збільшити кількість' }).click()
  await expect(line.getByRole('group', { name: 'Кількість: 2' })).toBeVisible()
  await expect(total).not.toHaveText(one)

  await line.getByRole('button', { name: 'Зменшити кількість' }).click()
  await expect(line.getByRole('group', { name: 'Кількість: 1' })).toBeVisible()
  await expect(total).toHaveText(one)
})

test('cart: a press before the saved cart has loaded keeps what was in it', async ({ page }) => {
  await addProductToCart(page)
  // A slow phone: the saved cart answers late, the buyer presses «У кошик» again before that
  await page.route(/\/api\/carts\/\d+\?/, async (route) => {
    await new Promise((r) => setTimeout(r, 3000))
    await route.continue()
  })
  const created: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/api\/carts\?/.test(r.url())) created.push(r.url())
  })
  const drawer = await addProductToCart(page)
  const line = drawer.getByRole('list', { name: 'Товари в кошику' }).getByRole('listitem').first()
  await expect(line.getByRole('group', { name: 'Кількість: 2' })).toBeVisible()
  expect(created).toEqual([])
})
