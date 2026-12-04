// Smoke 1 — home (desktop and phone): the hero, the header with the cart, the footer, and no errors in the console.
import { expect, isPhone, test } from './fixtures'

test('home renders: hero, header, footer, no console errors', async ({ page, consoleErrors }) => {
  await page.goto('/')
  const header = page.getByRole('banner').first()
  await expect(header.getByRole('link', { name: /на головну/ })).toBeVisible()
  await expect(header.getByRole('button', { name: 'Кошик' }).first()).toBeVisible()
  if (isPhone(page)) await expect(header.getByRole('button', { name: 'Меню' })).toBeVisible()
  else await expect(header.getByRole('navigation', { name: 'Головне меню' })).toBeVisible()

  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(page.getByRole('region', { name: 'Головні пропозиції' })).toBeVisible()

  const footer = page.getByRole('contentinfo').last()
  await footer.scrollIntoViewIfNeeded()
  await expect(footer).toBeVisible()

  await page.waitForLoadState('networkidle')
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([])
})
