// Smoke — the products list as a work table (components/admin/ProductsList): the test admin opens
// /admin/collections/products, switches to the «Чернетки» tab and back, finds a simple product by its SKU and changes
// its price right in the row (Enter → «Збережено», the new price is there after a reload), then puts the old price
// back the same way so the other tests see the smoke DB's prices. Uses the smoke DB copy (tests/smoke/prepare.ts).
import { SMOKE_ADMIN } from './env'
import { expect, test } from './fixtures'

const money = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.'))

test('admin: the products list filters, finds by SKU and saves a price typed in the row', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  await page.goto('/admin/collections/products')
  await expect(page.getByRole('heading', { level: 1, name: 'Товари' })).toBeVisible()
  await expect(page.getByRole('button', { name: /\+ Додати товар/ })).toBeVisible()

  // A tab: the address and the marked tab follow
  const tabs = page.getByRole('navigation', { name: 'Добірки товарів' })
  await tabs.getByRole('link', { name: /^Чернетки/ }).click()
  await page.waitForURL(/tab=drafts/)
  await expect(tabs.getByRole('link', { name: /^Чернетки/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await tabs.getByRole('link', { name: /^Усі/ }).click()
  await page.waitForURL((u) => !u.search.includes('tab='))

  // A simple product with a SKU (its row has a price box)
  const row = page
    .locator('tbody tr')
    .filter({ has: page.getByRole('textbox', { name: /^Ціна «/ }) })
    .filter({ hasText: /арт\. / })
    .first()
  await expect(row).toBeVisible()
  const sku = ((await row.locator('small').first().innerText()).match(/арт\. (\S+)/) ?? [])[1]
  expect(sku).toBeTruthy()
  const title = (await row.locator('.products-list__title').innerText()).trim()

  // Search by SKU: the list follows the typing (no Enter), the box keeps its focus
  const search = page.getByRole('searchbox', { name: 'Пошук товарів' })
  await search.fill(sku!)
  await page.waitForURL(/[?&]q=/)
  await expect(search).toBeFocused()
  const found = page.locator('tbody tr').filter({ hasText: title }).first()
  await expect(found).toBeVisible()

  // The price typed in the row: Enter saves it
  const price = found.getByRole('textbox', { name: /^Ціна «/ })
  const before = await price.inputValue()
  const next = String(Math.round(money(before)) + 1)
  await price.fill(next)
  await price.press('Enter')
  await expect(found.getByText('Збережено').first()).toBeVisible()
  await page.reload()
  const again = page
    .locator('tbody tr')
    .filter({ hasText: title })
    .first()
    .getByRole('textbox', { name: /^Ціна «/ })
  await expect(again).toHaveValue(next)

  // The old price back
  await again.fill(before)
  await again.press('Enter')
  const back = page.locator('tbody tr').filter({ hasText: title }).first()
  await expect(back.getByText('Збережено')).toBeVisible()

  // The crossed-out price in the row: not above the price → a message; above → saved; empty → none again
  const old = back.getByRole('textbox', { name: /^Стара ціна «/ })
  const oldBefore = await old.inputValue()
  await old.fill(String(Math.floor(money(before))))
  await old.press('Enter')
  // the narrow box says it in short; the whole rule is in its title
  await expect(back.getByTitle('Стара ціна має бути більшою за ціну')).toHaveText('Не вище ціни')
  await old.fill(String(Math.floor(money(before)) + 100))
  await old.press('Enter')
  await expect(
    back.locator('.products-list__quick.is-compareAt').getByText('Збережено'),
  ).toBeVisible()
  await old.fill(oldBefore)
  await old.press('Enter')
  await expect(
    back.locator('.products-list__quick.is-compareAt').getByText('Збережено'),
  ).toBeVisible()
})

// A product typed in but never published (autosave writes only a version; lib/drafts.server copies it to the main
// row): the list shows its name, the search finds it, the «Бренд» and «Категорія» filters (alone and together) narrow to it. Removed at the end.
test('admin: an unpublished draft is listed by its name, found and filtered by brand', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByRole('textbox', { name: /Електронна пошта/ }).fill(SMOKE_ADMIN.email)
  await page.getByRole('textbox', { name: 'Пароль' }).fill(SMOKE_ADMIN.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin')

  const api = page.request
  const brands = await (
    await api.get('/api/categories?where[kind][equals]=brand&limit=1&depth=0&sort=title')
  ).json()
  const brand = brands.docs[0] as { id: number; title: string }
  expect(brand).toBeTruthy()
  const cats = await (
    await api.get('/api/categories?where[kind][equals]=category&limit=1&depth=0&sort=title')
  ).json()
  const cat = cats.docs[0] as { id: number }
  expect(cat).toBeTruthy()
  // The old create address opens the «Новий товар» dialog; «Створити» saves the name and opens the form
  await page.goto('/admin/collections/products/create')
  await page.waitForURL(/\/admin\/collections\/products(\?|$)/)
  const dialog = page.getByRole('dialog', { name: 'Новий товар' })
  await expect(dialog).toBeVisible()
  const first = `Смоук новий ${Date.now()}`
  await dialog.getByRole('textbox', { name: 'Назва товару' }).fill(first)
  await dialog.getByRole('button', { name: 'Створити' }).click()
  await page.waitForURL(/\/admin\/collections\/products\/\d+/)
  const id = Number(page.url().match(/products\/(\d+)/)?.[1])
  expect(id).toBeGreaterThan(0)
  // The form: a draft, an honest publish label, «Готовність» says what is missing
  const status = page.getByRole('region', { name: 'Статус товару' })
  await expect(status).toContainText('Чернетка — покупці не бачать')
  await expect(status).toContainText('бракує: 3')
  await expect(page.locator('#action-save')).toHaveText('Опублікувати')
  // Publishing an unready product: one toast names what is missing, the fields get the red outline, nothing is sent
  let patched = false
  page.on('request', (r) => {
    const publish = r.method() === 'PATCH' && r.url().includes(`/api/products/${id}`)
    if (publish && (r.postData() ?? '').includes('published')) patched = true
  })
  await page.locator('#action-save').click()
  await expect(page.getByText('Щоб опублікувати, додайте: фото, ціну, категорію.')).toBeVisible()
  await expect(page.locator('.product-field-missing').first()).toBeVisible()
  expect(patched).toBe(false)
  // Then autosaves (a draft never published): the list must read them
  const title = `Смоук чернетка ${Date.now()}`
  try {
    const saved = await api.patch(`/api/products/${id}?draft=true&autosave=true&depth=0`, {
      data: { title, priceInUAH: 12300, categories: [brand.id, cat.id], _status: 'draft' },
    })
    expect(saved.ok()).toBe(true)

    await page.goto(`/admin/collections/products?tab=drafts&q=${encodeURIComponent(title)}`)
    const row = page.locator('tbody tr').filter({ hasText: title })
    await expect(row).toHaveCount(1)
    await expect(row).toContainText(brand.title)

    // The brand filter keeps the search and narrows to the brand
    await page.getByRole('combobox', { name: /^Бренд/ }).selectOption(String(brand.id))
    await page.waitForURL(new RegExp(`brand=${brand.id}`))
    await expect(page.locator('tbody tr').filter({ hasText: title })).toHaveCount(1)
    // Brand and category together (two filters on the same relation) still find it
    await page.getByRole('combobox', { name: /^Категорія/ }).selectOption(String(cat.id))
    await page.waitForURL(new RegExp(`cat=${cat.id}`))
    await expect(page.locator('tbody tr').filter({ hasText: title })).toHaveCount(1)
    await page.getByRole('button', { name: 'Скинути фільтри' }).click()
    await page.waitForURL((u) => !u.search.includes('brand='))
  } finally {
    await api.delete(`/api/products/${id}`)
  }
})
