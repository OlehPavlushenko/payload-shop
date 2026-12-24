// Smoke — the cabinet's «Адреси» on a computer and a phone: an empty form says what is missing and stays open; a filled
// one is saved, the dialog closes and the card appears (also right after opening the page, before the shop plugin knows
// its user); editing changes the card; a refusal is said in the dialog; the checkout starts with the newest one. Signs in as SMOKE_BUYER (tests/smoke/prepare.ts).
import type { Page } from '@playwright/test'

import { SMOKE_BUYER } from './env'
import { expect, test } from './fixtures'
import { addProductToCart } from './shop'

test.describe.configure({ mode: 'serial' })

const dialog = (page: Page) => page.getByRole('dialog')
const save = (page: Page) => dialog(page).getByRole('button', { name: 'Зберегти адресу' })
const fill = async (page: Page, name: string) => {
  const d = dialog(page)
  await d.locator('#firstName').fill(name)
  await d.locator('#lastName').fill('Смоук')
  await d.locator('#phone').fill('0501112233')
  await d.locator('#addressLine1').fill('вул. Тестова, 1')
  await d.locator('#city').fill('Київ')
  await d.locator('#postalCode').fill('01001')
}

test.beforeEach(async ({ page }) => {
  expect((await page.request.post('/api/users/login', { data: SMOKE_BUYER })).ok()).toBe(true)
})

test('addresses: a missing field is named, a full form saves and closes', async ({ page }) => {
  const name = `Марія${Date.now()}`
  await page.goto('/account/addresses')
  await page.getByRole('button', { name: /Додати адресу/ }).click()
  await save(page).click()
  await expect(dialog(page).getByText('Вкажіть ім’я.')).toBeVisible()
  await expect(dialog(page).getByText('Вкажіть поштовий індекс.')).toBeVisible()
  await fill(page, name)
  await save(page).click()
  await expect(dialog(page)).toBeHidden()
  const card = page.locator('article', { hasText: name })
  await expect(card).toBeVisible()

  await card.getByRole('button', { name: 'Редагувати' }).click()
  await expect(dialog(page).locator('#city')).toHaveValue('Київ')
  await dialog(page).locator('#city').fill('Львів')
  await save(page).click()
  await expect(dialog(page)).toBeHidden()
  await expect(card).toContainText('Львів')
  await page.reload()
  await expect(card).toContainText('Львів')
})

test('addresses: saves before the plugin knows its user, and says when it could not', async ({
  page,
}) => {
  const name = `Іван${Date.now()}`
  // The plugin's own «who am I» never answers in time: the form saves by itself and the page reloads
  await page.route('**/api/users/me*', (r) => r.abort())
  await page.goto('/account/addresses')
  await page.getByRole('button', { name: /Додати адресу/ }).click()
  await fill(page, name)
  await page.route('**/api/addresses', (r) =>
    r.request().method() === 'POST' ? r.fulfill({ status: 500, body: '{}' }) : r.continue(),
  )
  await save(page).click()
  await expect(dialog(page).getByText(/Не вдалося зберегти адресу/)).toBeVisible()
  await page.unroute('**/api/addresses')
  await page.unroute('**/api/users/me*')
  await save(page).click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.locator('article', { hasText: name })).toBeVisible()
})

test('addresses: the checkout starts with the saved address', async ({ page, stubDelivery }) => {
  await stubDelivery()
  await addProductToCart(page)
  await page.goto('/checkout')
  // Saved by the test above: Kyiv, found in the carrier's directory by its name, so the branch can be chosen
  await expect(page.locator('#co-city')).toHaveValue('Київ')
  await expect(page.locator('#co-point')).toBeEnabled()
  await expect(page.locator('#co-phone')).toHaveValue(/50.?111.?22.?33/)
  await page.getByRole('radio', { name: 'Кур’єр' }).check({ force: true })
  await expect(page.locator('#co-street')).toHaveValue('вул. Тестова')
  await expect(page.locator('#co-house')).toHaveValue('1')
})
