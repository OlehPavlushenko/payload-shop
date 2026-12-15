// Smoke 10 — «Зауваження» with the tester role (access/roles tester; tests/smoke/prepare.ts makes the account): the
// tester's admin home is /admin/remarks, the menu has no orders / content; the API keeps products, subscribers and
// orders closed to them. On a product page the «Зауваження» tab → «Позначити місце» → a click on the title → the note
// box → «Надіслати»: the pin and the panel row appear (components/Remarks); a drag outlines an area instead. In the admin the card shows the text and
// the place; «Виправлено» moves it out of «Відкриті». Runs on the smoke DB copy (admin project).
import { SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'
import { PRODUCT } from './shop'

const TEXT = 'Смоук: заголовок занадто близько до фото'

test('remarks: a tester marks a place on a page, the team closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const r = await page.request.post('/api/users/login', { data: SMOKE_STAFF.tester })
  expect(r.ok()).toBe(true)
  expect((await page.request.get('/api/subscribers?limit=1')).status()).toBe(403)
  const { docs } = (await (await page.request.get('/api/products?limit=1&depth=0')).json()) as {
    docs: { id: number }[]
  }
  expect((await page.request.patch(`/api/products/${docs[0].id}`, { data: {} })).status()).toBe(403)
  expect(
    ((await (await page.request.get('/api/orders?limit=1')).json()) as { totalDocs: number })
      .totalDocs,
  ).toBe(0)

  await page.goto('/admin')
  await page.waitForURL(/\/admin\/remarks/)
  const menu = page.locator('.shop-nav')
  await expect(menu.getByRole('link', { name: /^Зауваження/ })).toBeVisible()
  await expect(menu.getByRole('link', { name: /^Замовлення/ })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: /^Контент/ })).toHaveCount(0)

  // The storefront: the tab, the picker, a click on the title, the note
  await page.goto(`/products/${PRODUCT.slug}`)
  const title = page.getByRole('main').getByRole('heading', { level: 1, name: PRODUCT.title })
  await expect(title).toBeVisible()
  await page.getByRole('button', { name: /^Зауваження/ }).click()
  const panel = page.getByRole('complementary', { name: 'Зауваження до сторінки' })
  await panel.getByRole('button', { name: 'Позначити місце' }).click()
  await expect(page.getByText('Натисніть на елемент або обведіть область')).toBeVisible()
  const box = (await title.boundingBox())!
  await page.mouse.move(box.x + 20, box.y + box.height / 2)
  await page.mouse.click(box.x + 20, box.y + box.height / 2)
  const note = page.getByRole('dialog', { name: 'Нове зауваження' })
  await expect(note.getByText(`Місце: «${PRODUCT.title}»`)).toBeVisible()
  await note.getByRole('textbox').fill(TEXT)
  await note.getByRole('button', { name: 'Надіслати' }).click()
  await expect(page.getByText('Зауваження збережено')).toBeVisible()
  await expect(panel.getByText(TEXT)).toBeVisible()
  await expect(page.getByRole('button', { name: `Зауваження 1: ${TEXT}` })).toBeVisible()
  await page.screenshot({ path: 'data/smoke/shots/remarks-page.png' })
  // A drag outlines an area: the note box names it (then cancelled)
  await panel.getByRole('button', { name: 'Позначити місце' }).click()
  await page.mouse.move(box.x, box.y)
  await page.mouse.down()
  await page.mouse.move(box.x + 120, box.y + 60, { steps: 5 })
  await page.mouse.up()
  await expect(note.getByText(/Місце: «Область/)).toBeVisible()
  await note.getByRole('button', { name: 'Скасувати' }).click()
  // Over a native modal <dialog> (the promo popup): the page outside is inert, the layer moves into the dialog
  await panel.getByRole('button', { name: 'Закрити', exact: true }).click()
  await page.evaluate(() => {
    const d = document.createElement('dialog')
    d.id = 'smoke-modal'
    d.innerHTML = '<p style="padding:40px;font-size:24px">Модальне вікно</p>'
    document.body.append(d)
    d.showModal()
  })
  await page.locator('[data-remarks-ui] button', { hasText: 'Зауваження' }).first().click()
  await panel.getByRole('button', { name: 'Позначити місце' }).click()
  const modal = (await page.locator('#smoke-modal > p').boundingBox())!
  await page.mouse.click(modal.x + 30, modal.y + modal.height / 2)
  await expect(note.getByText(/Місце: «Модальне вікно · у вікні/)).toBeVisible()
  await note.getByRole('button', { name: 'Скасувати' }).click()
  await expect(page.locator('#smoke-modal')).toHaveJSProperty('open', true)
  await page.evaluate(() => document.getElementById('smoke-modal')?.remove())
  // A phone: the panel is a bottom sheet, the opened remark a card on top
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: `Зауваження 1: ${TEXT}` }).click()
  await expect(page.getByRole('dialog', { name: 'Зауваження 1' })).toBeVisible()
  await page.screenshot({ path: 'data/smoke/shots/remarks-phone.png' })
  await page.setViewportSize({ width: 1440, height: 900 })

  // The admin page: the card, then «Виправлено» takes it out of «Відкриті»
  await page.goto('/admin/remarks')
  const card = page.locator('.remarks__card').filter({ hasText: TEXT })
  await expect(card).toBeVisible()
  await expect(card.getByText(`Місце: «${PRODUCT.title}»`)).toBeVisible()
  // The screenshot taken on «Надіслати» is on the card (its own address, team only)
  const shot = card.locator('.remarks__shot img')
  await expect(shot).toBeVisible()
  await expect
    .poll(() => shot.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(300)
  await page.screenshot({ path: 'data/smoke/shots/admin-remarks.png', fullPage: true })
  await card.getByRole('button', { name: 'Виправлено' }).click()
  await expect(card).toHaveCount(0)
  await page.goto('/admin/remarks?status=fixed')
  await expect(page.locator('.remarks__card').filter({ hasText: TEXT })).toBeVisible()
})
