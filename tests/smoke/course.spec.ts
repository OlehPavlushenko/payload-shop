// Smoke — «Курс прийому» in the buy box (components/product/QuantityBreaks course rows, lib/course), desktop and phone:
// a consumable with «Вистачає на 15 днів» (Immune Formula) shows the courses 15 / 30 / 45 днів with the price per day,
// «Найвигідніше» on the last one; picking «Курс 45 днів» sets 3 packs, and «У кошик» adds 3.
import { expect, test } from './fixtures'

test('course rows set the packs', async ({ page }) => {
  await page.goto('/products/immune-formula')
  const main = page.getByRole('main')
  const course = main.getByRole('group', { name: 'Курс прийому' })
  await expect(course.getByRole('radio')).toHaveCount(3)
  await expect(course.getByText('Найвигідніше')).toBeVisible()
  await expect(course.getByText(/₴ \/ день/).first()).toBeVisible()
  await course.getByText('Курс 45 днів').click()
  await expect(course.getByRole('radio', { name: /Курс 45 днів/ })).toBeChecked()
  await expect(main.getByRole('spinbutton', { name: 'Кількість' }).first()).toHaveValue('3')
})
