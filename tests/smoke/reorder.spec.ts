// Smoke — «Курс закінчується»: the reminder's «Повторити замовлення» link (/checkout?reorder=<n>.<sig>) for the
// received order tests/smoke/prepare.ts made: the checkout opens with that product in the order and the buyer's
// name and phone filled; the address loses the reference. A forged reference leaves an empty cart.
import { readFileSync } from 'node:fs'

import { SMOKE_REORDER } from './env'
import { expect, test } from './fixtures'

test('reorder link refills the checkout', async ({ page }) => {
  const { ref, title } = JSON.parse(readFileSync(SMOKE_REORDER.file, 'utf8')) as {
    ref: string
    title: string
  }
  await page.goto(`/checkout?reorder=${ref}&utm_source=reorder&utm_medium=email`)
  await expect(page.locator('#co-name, input[autocomplete="name"]').first()).toHaveValue(
    SMOKE_REORDER.name,
    { timeout: 20_000 },
  )
  await expect(page.locator('input[type="tel"]').first()).toHaveValue(/50 123 45 67/)
  await expect(page.getByText(title).first()).toBeAttached()
  await expect(page).toHaveURL(/\/checkout$/)
})

test('a forged reorder link does nothing', async ({ request }) => {
  const res = await request.get('/next/reorder?ref=1001.0000000000000000')
  expect((await res.json()).ok).toBe(false)
})
