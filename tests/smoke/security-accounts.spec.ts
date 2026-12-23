// Smoke — the security fixes of 2026-12-23 stay fixed: opening the «Підтвердіть пошту» link confirms nothing; the address's
// owner sets a new password there and the one who registered it can't get in; short passwords, GraphQL, the pattern
// codes of discounts and the managers' Telegram alerts are closed to those who shouldn't have them; a shipped order
// keeps its payment. Runs on the smoke DB copy (the letter's token is read from it). SHOTS=<folder> saves the form's looks.
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

const row = (sql: string, ...args: (string | number)[]) => {
  const db = new DatabaseSync(path.resolve('data/smoke/smoke.db'), { readOnly: true })
  try {
    return db.prepare(sql).get(...args) as Record<string, string | number | null> | undefined
  } finally {
    db.close()
  }
}

test('security: a stranger cannot take an account on someone else’s e-mail', async ({
  page,
  request,
}) => {
  const email = `smoke-verify-${Date.now()}@example.test`
  const short = await request.post('/api/users', { data: { email, password: '1234567' } })
  expect(short.status()).toBe(400)
  await request.post('/api/users', { data: { email, name: 'Смоук', password: 'stranger-pass' } })
  const user = () => row('SELECT * FROM users WHERE email = ?', email)!
  const token = String(user()._verificationtoken ?? user()._verification_token ?? '')
  expect(token).not.toBe('')

  // A reset link the stranger got before must not open the account afterwards
  await request.post('/api/users/forgot-password', { data: { email } })
  const reset = String(user().reset_password_token ?? '')
  expect(reset).not.toBe('')

  await page.goto(`/verify-email?token=${token}`)
  await expect(page.getByRole('heading', { name: 'Підтвердіть пошту' })).toBeVisible()
  expect(user()._verified).toBeFalsy()
  if (process.env.SHOTS)
    for (const width of [360, 402, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.screenshot({ path: `${process.env.SHOTS}/verify-${width}.png` })
    }

  // The owner of the address doesn't know the stranger's password
  const form = page.locator('form', { has: page.locator('#password') })
  await page.locator('#password').fill('not-that-one')
  await form.getByRole('button', { name: 'Підтвердити й увійти' }).click()
  await expect(page.getByText('Пароль не підходить')).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/verify-error.png` })
  expect(user()._verified).toBeFalsy()

  await page.getByRole('button', { name: 'Не пам’ятаєте пароль? Задайте новий' }).click()
  await page.locator('#password').fill('owner-pass-1')
  await form.getByRole('button', { name: 'Підтвердити й увійти' }).click()
  await page.waitForURL(/\/account/)
  expect(user()._verified).toBeTruthy()

  const login = (password: string) =>
    request.post('/api/users/login', { data: { email, password } }).then((r) => r.status())
  expect(await login('stranger-pass')).toBe(401)
  expect(await login('owner-pass-1')).toBe(200)
  const again = await request.post('/api/users/reset-password', {
    data: { token: reset, password: 'stranger-again' },
  })
  expect(again.status()).toBe(403)
})

test('security: GraphQL, pattern codes and alerts are closed', async ({ request }) => {
  expect((await request.post('/api/graphql', { data: { query: '{__typename}' } })).ok()).toBe(false)
  const settings = await (await request.get('/api/globals/checkout-settings')).json()
  expect(settings.reorder?.discountCode).toBeUndefined()
  expect(settings.reviewAsk?.photoDiscountCode).toBeUndefined()

  await request.post('/api/users/login', { data: SMOKE_STAFF.tester })
  const link = await request.post('/api/globals/checkout-settings/notify/mine/link')
  expect(link.status()).toBe(403)
})

test('security: a sent order keeps its payment', async ({ request }) => {
  const o = row(
    "SELECT order_number, access_token FROM orders WHERE status IN ('shipped','completed') AND payment_status <> 'paid' AND access_token IS NOT NULL LIMIT 1",
  )
  test.skip(!o, 'no sent unpaid order in the copy')
  const r = await request.post('/next/checkout/retry', {
    data: { order: o!.order_number, t: o!.access_token, action: 'card' },
  })
  expect(r.status()).toBe(409)
})
