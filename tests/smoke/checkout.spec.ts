// Smoke 6 — checkout (desktop and phone): contacts, Nova Poshta branch (the directory is stubbed: no API key in
// the test server), «Накладений платіж», the offer accepted, «Підтвердити замовлення» → the thank-you page with
// the order number. The number goes to data/smoke/order-<project>.txt for the admin test.
import { writeFileSync } from 'node:fs'

import { expect, STUB_BRANCH, test } from './fixtures'
import { addProductToCart, PRODUCT } from './shop'

test('checkout with cash on delivery → thank-you page', async ({ page, stubDelivery }, info) => {
  await stubDelivery()
  await addProductToCart(page)
  await page.goto('/checkout')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: 'Оформлення замовлення' })).toBeVisible()

  await main.getByRole('textbox', { name: /Ім’я та прізвище/ }).fill('Смоук Тест')
  await main.getByRole('textbox', { name: /Телефон/ }).pressSequentially('671234567')
  await main.getByRole('textbox', { name: /Email/ }).fill('smoke-buyer@example.test')

  const delivery = main.getByRole('group', { name: /Доставка/ })
  await expect(delivery.getByRole('radio', { name: /Нова Пошта/ })).toBeChecked()
  await expect(delivery.getByRole('radio', { name: 'Відділення' })).toBeChecked()
  await delivery.getByRole('button', { name: 'Київ', exact: true }).click()
  await expect(delivery.getByRole('combobox', { name: /Місто/ })).toHaveValue('Київ')
  const branch = delivery.getByRole('combobox', { name: /Відділення/ })
  await expect(branch).toBeEnabled()
  await branch.click()
  await page.getByRole('option', { name: STUB_BRANCH.name }).click()
  // The field keeps «Відділення №1», the address is the line under it
  const [short, address] = STUB_BRANCH.name.split(': ')
  await expect(branch).toHaveValue(short)
  await expect(delivery.getByText(address, { exact: true })).toBeVisible()

  await main.getByRole('radio', { name: /Накладений платіж/ }).check()
  const terms = main.getByRole('checkbox', { name: /публічної оферти/ })
  if (!(await terms.isChecked())) await terms.check()

  await main.getByRole('button', { name: 'Підтвердити замовлення' }).click()
  await page.waitForURL(/\/checkout\/thank-you\?/)
  await expect(
    page.getByRole('heading', { level: 1, name: /Дякуємо! Замовлення прийнято/ }),
  ).toBeVisible()
  const numberText = await page.getByText(/Номер замовлення №\d+/).innerText()
  const number = numberText.match(/№(\d+)/)![1]
  await expect(
    page.getByRole('main').getByRole('link', { name: PRODUCT.title }).first(),
  ).toBeVisible()
  await expect(page.getByText(STUB_BRANCH.name)).toBeVisible()
  writeFileSync(`data/smoke/order-${info.project.name}.txt`, number)
})
