// Smoke 5 — cart drawer (desktop): quantity + and − change the line and the total «Разом».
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
