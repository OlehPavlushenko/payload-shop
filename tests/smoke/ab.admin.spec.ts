// Smoke — A/B tests (admin project): the demo experiment «Хіти перед категоріями» (tests/smoke/prepare →
// scripts/lib/demo-ab) is started from its panel; the home page then holds both variants of the moved section, a
// visitor sees exactly one of them, ?ab=<n>b shows B; «Зупинити» brings everyone back to A. Logs in as the test admin.
import { DEMO_AB_TITLE } from '../../scripts/lib/demo-ab'
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('A/B test: start, variants on the home page, stop', async ({ page, browser }) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/collections/ab-tests')
  await page.getByRole('link', { name: DEMO_AB_TITLE }).first().click()
  await expect(page.getByText('Секції: хто що бачить')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Лише B', checked: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Запустити' }).click()
  await expect(page.getByText(/Запущено/)).toBeVisible()
  await expect(page.getByText('Результати')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: 'data/smoke/shots/admin-ab-test.png', fullPage: true })
  const id = Number(/\/ab-tests\/(\d+)/.exec(page.url())?.[1])

  // A visitor sees one variant of the moved section; ?ab=<id>b shows B
  const visitor = await browser.newPage()
  const shown = async (p = visitor) =>
    p.evaluate(() =>
      [...document.querySelectorAll('[data-ab]')]
        .filter((e) => getComputedStyle(e).display !== 'none')
        .map((e) => e.getAttribute('data-ab')),
    )
  await expect
    .poll(
      async () => {
        await visitor.goto('/')
        return visitor.locator('[data-ab]').count()
      },
      { timeout: 30_000 },
    )
    .toBe(2)
  expect(await shown()).toHaveLength(1)
  await visitor.goto(`/?ab=${id}b`)
  expect(await shown()).toEqual([`${id}:b`])
  await visitor.goto(`/?ab=${id}a`)
  expect(await shown()).toEqual([`${id}:a`])

  await page.getByRole('button', { name: 'Зупинити' }).click()
  await expect(page.getByText(/Зупинено/).first()).toBeVisible()
  // The cached page is rebuilt on the next visits (the first may still get the old copy)
  await expect
    .poll(
      async () => {
        await visitor.goto('/')
        return visitor.locator('[data-ab]').count()
      },
      { timeout: 30_000 },
    )
    .toBe(0)
  await visitor.close()
})
