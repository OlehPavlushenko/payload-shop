// Smoke tests: the buyer's steps shared by the specs — open the test product and put it into the cart. On a
// desktop that opens the cart drawer «Кошик (N)»; on a phone the main «У кошик» adds it (the bottom bar «Швидка
// покупка» shows only after that button scrolled away) and a bottom panel «Додано в кошик» appears. Uses ./fixtures.
import type { Page } from '@playwright/test'

import { expect, isPhone } from './fixtures'

/** A simple product (no variants) with a stable slug in the imported BioHarmony catalogue. */
export const PRODUCT = { slug: 'macrosorb-sorbent', title: 'Macrosorb, сорбент', price: '280 ₴' }

export async function addProductToCart(page: Page) {
  await page.goto(`/products/${PRODUCT.slug}`)
  await expect(page.getByRole('heading', { level: 1, name: PRODUCT.title })).toBeVisible()
  if (isPhone(page)) {
    await page
      .getByRole('main')
      .getByRole('button', { name: 'У кошик', exact: true })
      .first()
      .click()
    const added = page.getByRole('dialog', { name: 'Додано в кошик' })
    await expect(added).toBeVisible()
    await expect(added.getByText(PRODUCT.title)).toBeVisible()
    return added
  }
  await page.getByRole('main').getByRole('button', { name: 'У кошик', exact: true }).first().click()
  const drawer = page.getByRole('dialog', { name: /^Кошик \(\d+\)/ })
  await expect(drawer).toBeVisible()
  await expect(
    drawer
      .getByRole('list', { name: 'Товари в кошику' })
      .getByRole('link', { name: PRODUCT.title }),
  ).toBeVisible()
  return drawer
}
