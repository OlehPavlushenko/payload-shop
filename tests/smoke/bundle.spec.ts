// Smoke 7 — «Збери свій набір» as a gift (desktop and phone): the /bundle hub → the detox builder, three products (phone: the ready set «Легкий старт»), «Зробити
// подарунком» → «Подарункова коробка» and a card text → «Додати набір у кошик»; the cart shows the set with
// «Подарунок» with the card and the box as the set card's last row; checkout with cash on delivery → the
// thank-you page shows the set as one card with the box and the card text in its footer (lib/orders/composition).
// Needs the demo packaging and the Bundles global's gift on (scripts/lib/demo-gift-wrap, `pnpm seed:demo`).
import { expect, isPhone, STUB_BRANCH, test } from './fixtures'

const CARD = 'З днем народження! Смоук'

test('a bundle set as a gift → packaging and card in the order', async ({ page, stubDelivery }) => {
  await stubDelivery()
  // The hub lists the builders; its detox card leads to the builder
  await page.goto('/bundle')
  await expect(page.getByRole('heading', { level: 1, name: /Збери свій/ })).toBeVisible()
  await page.getByRole('link', { name: /детокс-набір/ }).click()
  await page.waitForURL(/\/bundle\/detox$/)
  const main = page.getByRole('main')
  // Desktop: three products one by one; phone: the ready set «Легкий старт» (3 products) in one tap
  if (isPhone(page)) await main.getByRole('button', { name: /Легкий старт/ }).click()
  else {
    const adds = main.getByRole('list').getByRole('button', { name: 'У набір', exact: true })
    for (let i = 0; i < 3; i++) await adds.first().click()
  }
  await expect(main.getByRole('button', { name: 'У наборі', exact: true })).toHaveCount(3)

  // The set panel: beside the products on desktops, a sheet from the phone bar
  if (isPhone(page)) await page.getByRole('button', { name: 'Показати набір' }).click()
  const panel = isPhone(page)
    ? page.getByRole('dialog', { name: 'Ваш набір' })
    : page.getByRole('complementary', { name: 'Ваш набір' })
  await panel.getByRole('button', { name: /Зробити подарунком/ }).click()

  const gift = page.getByRole('dialog', { name: 'Зробити набір подарунком' })
  await expect(gift).toBeVisible()
  await gift.getByText('Подарункова коробка', { exact: true }).click()
  await gift.getByRole('textbox', { name: /Текст листівки/ }).fill(CARD)
  await gift.getByRole('button', { name: 'Готово' }).click()
  await expect(gift).toBeHidden()
  await expect(panel.getByRole('button', { name: /Це подарунок/ })).toContainText(
    'Подарункова коробка + листівка',
  )
  await expect(panel.getByText('+79 ₴')).toBeVisible()

  await panel.getByRole('button', { name: 'Додати набір у кошик' }).click()
  const drawer = page.getByRole('dialog', { name: /^Кошик \(\d+\)/ })
  await expect(drawer).toBeVisible()
  const set = drawer.getByRole('group', { name: /Набір/ })
  await expect(set.getByText('Подарунок')).toBeVisible()
  await expect(set.getByText(`«${CARD}»`)).toBeVisible()
  // The packaging is the set's own last row, not a separate line
  await expect(set.getByRole('link', { name: 'Подарункова коробка' })).toBeVisible()
  await expect(set.getByText(/Пакування · 79/)).toBeVisible()

  await page.goto('/checkout')
  const form = page.getByRole('main')
  await form.getByRole('textbox', { name: /Ім’я та прізвище/ }).fill('Смоук Подарунок')
  await form.getByRole('textbox', { name: /Телефон/ }).pressSequentially('671234568')
  await form.getByRole('textbox', { name: /Email/ }).fill('smoke-gift@example.test')
  const delivery = form.getByRole('group', { name: /Доставка/ })
  await delivery.getByRole('button', { name: 'Київ', exact: true }).click()
  const branch = delivery.getByRole('combobox', { name: /Відділення/ })
  await expect(branch).toBeEnabled()
  await branch.click()
  await page.getByRole('option', { name: STUB_BRANCH.name }).click()
  await form.getByRole('radio', { name: /Накладений платіж/ }).check()
  const terms = form.getByRole('checkbox', { name: /публічної оферти/ })
  if (!(await terms.isChecked())) await terms.check()
  await form.getByRole('button', { name: 'Підтвердити замовлення' }).click()

  await page.waitForURL(/\/checkout\/thank-you\?/)
  const done = page.getByRole('main')
  // The set is one card (lib/orders/composition): its saving once, the packaging and the card text in its footer
  await expect(done.getByText(/% на набір/).first()).toBeVisible()
  await expect(done.getByText(/Пакування:\s*Подарункова коробка/).first()).toBeVisible()
  await expect(done.getByText(`«${CARD}»`).first()).toBeVisible()
})
