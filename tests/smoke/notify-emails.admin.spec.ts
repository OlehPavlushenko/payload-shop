// Smoke — «Листи про нові замовлення на пошту» (CheckoutSettings → Сповіщення, components/admin/NotifySettings
// ManagerEmails, lib/managerEmails.server): a staff account joins in one click («отримує»), any other address waits
// for its confirmation letter («чекає підтвердження»; OUTBOUND_OFF only logs the letter); saving the settings with an
// old copy of the list keeps the list (CheckoutSettings keepNotifyLists); «прибрати» empties it again. Smoke DB copy.
import { SMOKE_ADMIN, SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

const OTHER = 'smoke-warehouse@example.test'

test('admin: managers e-mails — staff in one click, others confirm first, the form never overwrites the list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 1000 })
  expect((await page.request.post('/api/users/login', { data: SMOKE_ADMIN })).ok()).toBe(true)

  await page.goto('/admin/globals/checkout-settings')
  await page.getByRole('button', { name: 'Менеджерам', exact: true }).click()
  const block = page.locator('.manager-emails')
  await expect(block).toBeVisible()

  await block
    .getByRole('button', { name: new RegExp(SMOKE_STAFF.manager.email.replace(/\./g, '\\.')) })
    .click()
  await expect(
    block.getByRole('listitem').filter({ hasText: SMOKE_STAFF.manager.email }),
  ).toContainText('отримує')

  await block.getByRole('textbox', { name: 'Нова адреса' }).fill(OTHER)
  await block.getByRole('button', { name: 'Додати', exact: true }).click()
  await expect(block.getByRole('listitem').filter({ hasText: OTHER })).toContainText(
    'чекає підтвердження',
  )

  // An old copy of the settings saved over it (like a form opened before): the lists stay
  expect(
    (
      await page.request.post('/api/globals/checkout-settings', {
        data: { notify: { emails: '', emailPending: [] } },
      })
    ).ok(),
  ).toBe(true)
  const state = (await (
    await page.request.get('/api/globals/checkout-settings/notify/emails')
  ).json()) as {
    list: { email: string }[]
    pending: { email: string }[]
  }
  expect(state.list.map((x) => x.email)).toContain(SMOKE_STAFF.manager.email)
  expect(state.pending.map((x) => x.email)).toContain(OTHER)

  // A wrong confirmation link adds nothing
  const bad = await page.request.get(
    `/next/notify/confirm?e=${encodeURIComponent(OTHER)}&x=${Date.now() + 1000}&s=nope`,
  )
  expect(bad.status()).toBe(400)

  for (const email of [SMOKE_STAFF.manager.email, OTHER]) {
    await block
      .getByRole('listitem')
      .filter({ hasText: email })
      .getByRole('button', { name: 'прибрати' })
      .click()
    await expect(block.getByRole('listitem').filter({ hasText: email })).toHaveCount(0)
  }
})
