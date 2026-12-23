// Smoke 9 — the theme editor (/admin/theme, components/admin/ThemeEditor): the storefront loads in the preview frame,
// a typed accent colour and the layout variants (header, card, product page, footer, button shape) reach the frame before saving (components/ThemePreview), a bad contrast is warned about,
// and «Зберегти» puts the colour into the storefront's own theme CSS. Runs on the smoke DB copy (admin project).
// Screenshots: data/smoke/shots/admin-theme*.png.
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

test('admin theme editor: live preview, contrast warning, save', async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 1000 })
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/theme')
  const frame = page.frameLocator('iframe[title="Попередній перегляд сайту"]')
  await expect(frame.locator('header').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Усі написи добре читаються.')).toBeVisible()

  // A colour typed in the editor reaches the frame without saving
  await page.locator('.theme-editor__color').first().locator('.theme-editor__hex').fill('#b5532c')
  await expect
    .poll(() =>
      frame
        .locator('html')
        .evaluate((el) => getComputedStyle(el).getPropertyValue('--primary').trim()),
    )
    .toBe('#b5532c')
  await expect(page.getByText('Є незбережені зміни')).toBeVisible()

  // A pale text colour is warned about
  const text = page
    .locator('.theme-editor__color')
    .filter({ has: page.locator('.theme-editor__color-name', { hasText: /^Текст$/ }) })
  await text.locator('.theme-editor__hex').fill('#dddddd')
  await expect(page.getByText(/Текст погано видно на фоні сторінки/)).toBeVisible()
  await page.screenshot({ path: 'data/smoke/shots/admin-theme.png' })
  await text.getByRole('button').click()
  await expect(page.getByText('Усі написи добре читаються.')).toBeVisible()

  // Layout variants reach the frame as attributes of its <html>, button shape as a variable
  await page.getByRole('radio', { name: 'Логотип по центру' }).click()
  await page.getByRole('radio', { name: 'У рамці' }).click()
  await page.getByRole('radio', { name: 'Округлі' }).click()
  await page.getByRole('radio', { name: 'Фото праворуч' }).click()
  await page.getByRole('radio', { name: 'Темний підвал' }).click()
  await expect(frame.locator('html')).toHaveAttribute('data-header', 'centered')
  await expect(frame.locator('html')).toHaveAttribute('data-card', 'framed')
  await expect(frame.locator('html')).toHaveAttribute('data-product', 'reverse')
  await expect(frame.locator('html')).toHaveAttribute('data-footer', 'dark')
  await expect
    .poll(() =>
      frame
        .locator('html')
        .evaluate((el) => getComputedStyle(el).getPropertyValue('--btn-radius').trim()),
    )
    .toBe('999px')
  await page.screenshot({ path: 'data/smoke/shots/admin-theme-layout.png' })

  await page.getByRole('radio', { name: 'Телефон' }).click()
  await page.getByRole('tab', { name: 'Каталог' }).click()
  await expect(frame.locator('main').first()).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(() =>
      frame
        .locator('html')
        .evaluate((el) => getComputedStyle(el).getPropertyValue('--primary').trim()),
    )
    .toBe('#b5532c')
  await expect(frame.locator('main a[href^="/products/"]').first()).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'data/smoke/shots/admin-theme-phone.png' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.screenshot({ path: 'data/smoke/shots/admin-theme-1280.png' })
  await page.setViewportSize({ width: 900, height: 900 })
  await page.screenshot({ path: 'data/smoke/shots/admin-theme-900.png', fullPage: true })
  await page.setViewportSize({ width: 1680, height: 1000 })

  await page.getByRole('button', { name: 'Зберегти' }).click()
  await expect(page.getByText(/Збережено/)).toBeVisible()
  await page.goto('/')
  await expect(page.locator('style#site-theme')).toHaveCount(1)
  expect(await page.locator('style#site-theme').textContent()).toContain('--primary:#b5532c')
  await expect(page.locator('html')).toHaveAttribute('data-card', 'framed')
})

// Both menu links lead to this one screen: the tab follows the menu, and the menu doesn't change its width
test('admin: the menu opens «Тема й логотип» and «Конструктор сторінок» as their own tabs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 1000 })
  await page.request.post('/api/users/login', { data: SMOKE_ADMIN })
  await page.goto('/admin/theme?tab=pages')
  const tab = (name: string) => page.getByRole('tab', { name, exact: true })
  await expect(tab('Сторінки')).toHaveAttribute('aria-selected', 'true')
  const width = async () => (await page.locator('.shop-nav__list').boundingBox())!.width
  const before = await width()
  await page.locator('.shop-nav__sub', { hasText: 'Тема й логотип' }).click()
  await expect(tab('Вигляд')).toHaveAttribute('aria-selected', 'true')
  expect(await width()).toBe(before)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/theme-menu.png` })
  await tab('Сторінки').click()
  await expect(page.locator('.shop-nav__sub.is-current')).toHaveText('Конструктор сторінок')
  await page.locator('.shop-nav__sub', { hasText: 'Тема й логотип' }).click()
  await expect(tab('Вигляд')).toHaveAttribute('aria-selected', 'true')
})
