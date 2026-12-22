// Smoke — a press on the header's buttons before the page's code has come (a slow phone, the first visit after an
// update) isn't lost: the cart (every width), the ☰ menu and the search (phone) open once the code is here
// (utilities/earlyPress). The code is held back by the test until the press is made. Uses ./fixtures.
import { expect, isPhone, test } from './fixtures'

const BUTTONS = [
  { early: 'cart', dialog: /^Кошик/, phone: false },
  { early: 'menu', dialog: 'Меню', phone: true },
  { early: 'search', dialog: /Пошук/, phone: true },
]
for (const { early, dialog, phone } of BUTTONS)
  test(`a press on «${early}» before the code came opens it later`, async ({ page }) => {
    test.skip(phone && !isPhone(page), 'a phone button')
    let release = () => {}
    const pressed = new Promise<void>((done) => (release = done))
    await page.route('**/_next/static/**/*.js*', async (route) => {
      await pressed
      await route.continue()
    })
    await page.goto('/shop', { waitUntil: 'commit' })
    await page.locator(`[data-early="${early}"]:visible`).first().click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    release()
    await expect(page.getByRole('dialog', { name: dialog })).toBeVisible({ timeout: 15_000 })
  })
