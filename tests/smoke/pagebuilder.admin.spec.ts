// Smoke — the page builder (/admin/theme → «Сторінки», components/admin/ThemeEditor/PageBuilder) on the smoke DB copy:
// the home page's sections are listed, the preview frame shows the page's draft; hiding a section saves the draft and
// the frame loses that section (data-block), the buyers' page keeps it until «Опублікувати»; publishing hides it there (the cached page is rebuilt
// on the next visits), showing it again and publishing brings it back; typing in one section's heading shows it in the frame (only that section
// is rendered again), «Скасувати зміни» brings the page back. Screenshot: data/smoke/shots/admin-pagebuilder.png.
import type { Request } from '@playwright/test'

import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('page builder: hide a section in the draft, publish, bring it back', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1680, height: 1000 })
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/theme')
  await page.getByRole('tab', { name: 'Сторінки' }).click()
  const rows = page.locator('.page-builder__row')
  await expect(rows.first()).toBeVisible({ timeout: 30_000 })
  const frame = page.frameLocator('iframe[title="Попередній перегляд сайту"]')
  await expect(frame.locator('[data-block]').first()).toBeAttached({ timeout: 30_000 })

  // What a buyer (no draft mode) sees now
  // Some home sections stream in after the first paint: count once the page has settled
  const buyer = await browser.newPage()
  const blocks = async () => {
    await buyer.waitForLoadState('load')
    let last = -1
    for (let i = 0; i < 20; i++) {
      const n = await buyer.locator('[data-block]').count()
      if (n === last) return n
      last = n
      await buyer.waitForTimeout(400)
    }
    return last
  }
  await buyer.goto('/')
  const live = await blocks()
  expect(live).toBeGreaterThan(2)

  // The trust bar row: hide it → the draft is saved, the frame (draft mode) loses it, the buyer still has it
  const row = rows.filter({ hasText: 'Смуга переваг' }).first()
  const target = (await row.count()) ? row : rows.nth(2)
  await target.getByRole('button', { name: 'Сховати' }).click()
  await expect(page.getByText('Чернетку збережено — покупці її ще не бачать')).toBeVisible({
    timeout: 15_000,
  })
  await expect(target).toHaveClass(/is-hidden/)
  await expect.poll(() => frame.locator('[data-block]').count(), { timeout: 15_000 }).toBe(live - 1)
  await page.screenshot({ path: 'data/smoke/shots/admin-pagebuilder.png' })
  await buyer.reload()
  expect(await blocks()).toBe(live)

  // Publish → the buyer's page loses it too; show it again and publish → back
  await page.getByRole('button', { name: 'Опублікувати' }).click()
  await expect(page.getByText(/Опубліковано — покупці вже бачать/)).toBeVisible({ timeout: 15_000 })
  await expect
    .poll(
      async () => {
        await buyer.reload()
        return blocks()
      },
      { timeout: 30_000 },
    )
    .toBe(live - 1)
  await target.getByRole('button', { name: 'Показати' }).click()
  await expect(page.getByText('Чернетку збережено — покупці її ще не бачать')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Опублікувати' }).click()
  await expect(page.getByText(/Опубліковано — покупці вже бачать/)).toBeVisible({ timeout: 15_000 })
  await expect
    .poll(
      async () => {
        await buyer.reload()
        return blocks()
      },
      { timeout: 30_000 },
    )
    .toBe(live)
  await buyer.close()

  // Typing in one section's heading: the frame renders only that section again (ThemePreview «section»,
  // ThemePreview/renderSection) and shows the new words; «Скасувати зміни» brings the published page back
  let edited = false
  const count = Math.min(await rows.count(), 8)
  for (let i = 0; i < count && !edited; i++) {
    const r = rows.nth(i)
    if (/is-hidden/.test((await r.getAttribute('class')) ?? '')) continue
    await r.locator('.page-builder__name').click()
    const field = r.getByRole('textbox', { name: /^Заголовок/ }).first()
    if (!(await field.isVisible().catch(() => false))) {
      await r.locator('.page-builder__name').click()
      continue
    }
    const word = `Смоук ${Date.now() % 100000}`
    // The one-section path is a server action (POST with next-action); a whole-page refresh would be an RSC GET
    const seen = { action: 0, refresh: 0 }
    const onRequest = (req: Request) => {
      if (req.frame() === page.mainFrame()) return
      const h = req.headers()
      if (req.method() === 'POST' && h['next-action']) seen.action++
      else if (req.isNavigationRequest()) seen.refresh++
      else if (req.method() === 'GET' && h['rsc'] === '1' && !h['next-router-prefetch'])
        seen.refresh++
    }
    page.on('request', onRequest)
    const started = Date.now()
    await field.fill(word)
    await expect(frame.getByText(word).first()).toBeVisible({ timeout: 15_000 })
    page.off('request', onRequest)
    expect(seen.action).toBeGreaterThan(0)
    expect(seen.refresh).toBe(0)
    console.log(`page builder: one section shown again in ${Date.now() - started} ms`)
    edited = true
  }
  expect(edited).toBe(true)
  await page.getByRole('button', { name: 'Скасувати зміни' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Скасувати зміни' }).click()
  await expect(page.getByRole('button', { name: 'Опублікувати' })).toBeDisabled({ timeout: 15_000 })
})
