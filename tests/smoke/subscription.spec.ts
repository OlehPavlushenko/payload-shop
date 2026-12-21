// Smoke — «Підписка» (app «subscriptions», docs/subscriptions.md), desktop and phone: on a product marked for it
// (Intellect: a pack lasts 15 days) the «Підписка» switch picks the plan nearest a month — every 30 days, 2 packs —
// → «У кошик» → the cart line says «Підписка» → the checkout (cash on delivery) asks for the subscription consent
// and shows the «Підписка» discount → the thank-you page links «Керувати підпискою» → the subscription page →
// «Підтвердити доставку» places the next order (a new number, the order's «Підписка» card says «Доставка №2 за підпискою»);
// back on that page: pause for a month and resume, then cancel (a reason, its alternative shown, «Скасувати
// підписку») → the cancelled view. Uses ./fixtures, ./shop.
import { expect, isPhone, STUB_BRANCH, test } from './fixtures'

const SUB = { slug: 'intellect-pidtrymka-mozku', title: 'Intellect' }

test('subscribe on the product page, confirm the next delivery, pause, cancel', async ({
  page,
  stubDelivery,
}) => {
  await stubDelivery()
  await page.goto(`/products/${SUB.slug}`)
  const main = page.getByRole('main')
  await main.getByRole('radio', { name: /Підписка/ }).click()
  await expect(main.getByRole('radio', { name: /30 днів/ })).toBeChecked()
  await expect(main.getByRole('spinbutton', { name: 'Кількість' }).first()).toHaveValue('2')
  await main.getByRole('button', { name: 'У кошик', exact: true }).first().click()
  // Added: the drawer (desktop, its line says «Підписка −10%») or the «Додано в кошик» panel (phone)
  const added = page.getByRole('dialog', { name: /^Кошик \(\d+\)|Додано в кошик/ })
  await expect(added).toBeVisible()
  if (!isPhone(page)) await expect(added.getByText(/Підписка −10%/)).toBeVisible()

  await page.goto('/checkout')
  const form = page.getByRole('main')
  await form.getByRole('textbox', { name: /Ім’я та прізвище/ }).fill('Підписка Тест')
  await form.getByRole('textbox', { name: /Телефон/ }).pressSequentially('671234500')
  const delivery = form.getByRole('group', { name: /Доставка/ })
  await delivery.getByRole('button', { name: 'Київ', exact: true }).click()
  const branch = delivery.getByRole('combobox', { name: /Відділення/ })
  await expect(branch).toBeEnabled()
  await branch.click()
  await page.getByRole('option', { name: STUB_BRANCH.name }).click()
  await form.getByRole('radio', { name: /Накладений платіж/ }).check()
  // The consent shows while the cart has a subscription; the 10 % comes off (2 × 355 ₴ = 710 ₴ → 639 ₴)
  await expect(form.getByRole('checkbox', { name: /Оформлюю підписку: Intellect/ })).toBeVisible()
  await expect(form.getByText('639 ₴').first()).toBeVisible()

  // Without the consent the order waits and says why
  await form.getByRole('button', { name: 'Підтвердити замовлення' }).click()
  await expect(form.getByText(/Підтвердіть умови підписки/)).toBeVisible()
  await form.getByRole('checkbox', { name: /Оформлюю підписку/ }).check()
  await form.getByRole('button', { name: 'Підтвердити замовлення' }).click()
  await page.waitForURL(/\/checkout\/thank-you\?/)
  const first = (await page.getByText(/Номер замовлення №\d+/).innerText()).match(/№(\d+)/)![1]

  await page.getByRole('link', { name: 'Керувати підпискою' }).click()
  await page.waitForURL(/\/subscription\/\d+\./)
  const manage = page.url()
  await expect(page.getByRole('heading', { level: 1, name: 'Ваша підписка' })).toBeVisible()
  await expect(page.getByText(SUB.title).first()).toBeVisible()
  await page.getByRole('button', { name: 'Підтвердити доставку' }).click()
  await page.waitForURL(/\/checkout\/thank-you\?/)
  const second = (await page.getByText(/Номер замовлення №\d+/).innerText()).match(/№(\d+)/)![1]
  expect(Number(second)).toBeGreaterThan(Number(first))
  await expect(page.getByText(/Доставка №2 за підпискою/).first()).toBeVisible()

  // Back on the subscription page: pause for a month, resume; cancel — a reason, its one alternative, «Скасувати»
  await page.goto(manage)
  await page.getByRole('button', { name: 'На місяць' }).click()
  await expect(page.getByRole('heading', { name: 'Підписка на паузі' })).toBeVisible()
  await expect(page.getByText('На паузі до')).toBeVisible()
  await page.getByRole('button', { name: 'Відновити зараз' }).click()
  await expect(page.getByRole('heading', { name: 'Пауза', exact: true })).toBeVisible()
  await expect(page.getByText('Наступна доставка', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Скасувати підписку' }).click()
  await expect(page.getByRole('heading', { name: 'Чому скасовуєте?' })).toBeVisible()
  const cancel = page.getByRole('button', { name: 'Скасувати підписку' })
  await expect(cancel).toBeDisabled()
  await page.getByRole('button', { name: 'Роблю перерву' }).click()
  await expect(page.getByRole('button', { name: 'Пауза на 2 місяці' })).toBeVisible()
  await cancel.click()
  await expect(page.getByText(/Підписку скасовано. Щоб отримувати товари знову/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Що було в підписці' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Скасувати підписку' })).toHaveCount(0)
})
