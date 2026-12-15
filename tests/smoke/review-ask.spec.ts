// Smoke — «Відгук після отримання»: the signed page /review/<n>.<sig> of the received order tests/smoke/prepare.ts made
// greets the buyer, lists the product; a tap on the 5th star opens the review dialog with the name filled and no
// e-mail field, and a sent review turns the card into «Дякуємо!». A forged reference is a 404.
import { readFileSync } from 'node:fs'

import { SMOKE_REORDER } from './env'
import { expect, test } from './fixtures'

test('review page from the ask: rate a product of the order', async ({ page }) => {
  const { reviewRef, title } = JSON.parse(readFileSync(SMOKE_REORDER.file, 'utf8')) as {
    reviewRef: string
    title: string
  }
  await page.goto(`/review/${reviewRef}?utm_source=review_ask&utm_medium=email`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('як вам покупка?')
  const card = page.locator('li', { hasText: title })
  await card.getByRole('button', { name: '5 з 5' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('input[name="name"]')).toHaveValue(SMOKE_REORDER.name.split(' ')[0])
  await expect(dialog.locator('input[name="email"]')).toHaveCount(0)
  await dialog.locator('textarea[name="text"]').fill('Смоук: усе прийшло ціле, якість чудова.')
  await dialog.getByRole('button', { name: 'Надіслати відгук' }).click()
  await expect(dialog.getByText('Дякуємо за відгук!')).toBeVisible({ timeout: 15_000 })
  await dialog.getByRole('button', { name: 'Добре' }).click()
  await expect(card.getByText('Дякуємо!')).toBeVisible()
})

test('a forged review link is a 404', async ({ request }) => {
  const res = await request.get('/review/1001.0000000000000000')
  expect(res.status()).toBe(404)
})
