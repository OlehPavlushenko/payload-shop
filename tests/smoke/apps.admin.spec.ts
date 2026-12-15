// Smoke 8 — the owner's app pages (admin project, after the order test): «Переїзд з іншої платформи» reads a small
// Horoshop-style CSV and shows the report (nothing is imported: «Перенести» isn't pressed), «Реклама й конверсії»
// shows its three account cards. Screenshots go to data/smoke/shots for a look. Logs in as the test admin of the DB copy.
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('admin apps: shop move report and ads page', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/globals/shop-import')
  await expect(page.getByText('1. Файл зі старого магазину')).toBeVisible()
  const csv = [
    'Артикул;Назва (UA);Ціна;Стара ціна;Розділ;Фото;Бренд;Наявність;Батьківський артикул',
    'SM-1;Тестовий крем 50 мл;300;400;Догляд > Обличчя;;Smoke;В наявності;SM',
    'SM-2;Тестовий крем 100 мл;500;;Догляд > Обличчя;;Smoke;Немає в наявності;SM',
    'SM-3;Тестове мило;90;;Догляд > Тіло;;Smoke;В наявності;',
  ].join('\n')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'horoshop.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByRole('button', { name: 'Прочитати' }).click()
  await expect(page.getByText('Експорт Horoshop')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Тестовий крем' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Перенести/ })).toBeEnabled()
  await page.screenshot({ path: 'data/smoke/shots/admin-shop-import.png', fullPage: true })

  await page.goto('/admin/globals/ad-tracking')
  await expect(page.getByText('Google Analytics 4').first()).toBeVisible()
  await expect(page.getByText('Meta (Facebook, Instagram)').first()).toBeVisible()
  await page.screenshot({ path: 'data/smoke/shots/admin-ad-tracking.png', fullPage: true })
})
