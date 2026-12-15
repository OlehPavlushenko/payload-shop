// Smoke 8 — «Разом вигідніше» on a product page (desktop and phone): the shake with its collagen and shaker
// (demo data: `pnpm demo:together`, set discount 10 % in «Оформлення замовлення»), «Вистачає на» under the title,
// «Додати 3 товари · економія …» → the cart shows the set «Комплект «Купують разом»» with its saving, and its
// «Змінити» leads back to the product's block (/bundle/together-<id> → /products/<slug>#together).
import { expect, isPhone, test } from './fixtures'

const SLUG = 'mix-protein-control-shake'

test('bought together: the set with its discount lands in the cart', async ({ page }) => {
  await page.goto(`/products/${SLUG}`)
  const main = page.getByRole('main')
  await expect(main.getByText(/Вистачає на \d+/).first()).toBeVisible()

  const block = main.getByRole('region', { name: 'Разом вигідніше' })
  await expect(block).toBeVisible()
  await expect(block.getByText('−10%', { exact: true })).toBeVisible()
  await block.getByRole('button', { name: /^Додати 3 товари · економія/ }).click()

  // Desktop: the drawer opens; phone: open the cart page's drawer from the header
  const drawer = page.getByRole('dialog', { name: /^Кошик \(\d+\)/ })
  if (isPhone(page) && !(await drawer.isVisible()))
    await page.getByRole('button', { name: /Кошик/ }).first().click()
  await expect(drawer).toBeVisible()
  const set = drawer.getByRole('group', { name: 'Набір «Комплект «Купують разом»»' })
  await expect(set).toBeVisible()
  await expect(set.getByText(/^Економія \d/)).toBeVisible()

  await set.getByRole('link', { name: 'Змінити' }).click()
  await page.waitForURL(new RegExp(`/products/${SLUG}#together$`))
})
