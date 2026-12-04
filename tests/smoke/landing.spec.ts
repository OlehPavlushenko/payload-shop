// Smoke — the Start Box landing (/catalog/start-box, desktop and phone): the offer hero is the page's only h1, the
// buyer ↔ partner table and the three sets show, «Стати партнером» scrolls to the sign-up form, and a filled form
// is accepted (the confirmation replaces it; the managers' Telegram alert is blocked by OUTBOUND_OFF). No console
// errors. Needs the demo landing (`pnpm seed:demo`) in the copied DB.
import { expect, test } from './fixtures'

test('start box landing: hero, comparison, sets, sign-up form', async ({ page, consoleErrors }) => {
  await page.goto('/catalog/start-box')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(main.getByRole('heading', { level: 1 })).toContainText('30%')

  await expect(main.getByRole('table')).toBeVisible()
  await expect(main.locator('#catalog').getByRole('article')).toHaveCount(3)

  await main
    .locator('[data-section="offerHero"]')
    .getByRole('link', { name: 'Стати партнером' })
    .click()
  const form = page.locator('#zaiavka form')
  await expect(form).toBeInViewport()

  await form.getByLabel('Ваше імʼя').fill('Тест Смоук')
  await form.getByLabel('Телефон').fill('+380 50 000 00 00')
  await form.getByRole('button', { name: 'Надіслати заявку' }).click()
  await expect(page.locator('#zaiavka')).toContainText('Дякуємо!', { timeout: 15_000 })

  await page.waitForLoadState('networkidle')
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([])
})
