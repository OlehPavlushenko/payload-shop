// Smoke — «Порівняння» (app/(app)/compare: CompareTable + CompareParts): two products picked with «Порівняти» on
// their pages, /compare opens them as columns (photo, title, price, «У кошик» / «Обрати варіант»,
// «×»), «Лише відмінності» hides rows that are the same for both, «×» leaves one column and puts the link in step.
import { expect, test } from './fixtures'

test('compare: pick two products, see them side by side, only differences, remove one', async ({
  page,
}) => {
  // Two products from the catalogue, each picked with «Порівняти» on its page (the cards show the toggle only on
  // desktops with a mouse)
  await page.goto('/shop')
  const links = page.getByRole('main').locator('article a[href^="/products/"]')
  // evaluateAll does not wait: the cards first
  await expect(links.first()).toBeVisible()
  const hrefs = [...new Set(await links.evaluateAll((a) => a.map((x) => x.getAttribute('href')!)))]
  expect(hrefs.length).toBeGreaterThanOrEqual(2)
  const titles: string[] = []
  for (const href of hrefs.slice(0, 2)) {
    await page.goto(href)
    titles.push((await page.getByRole('heading', { level: 1 }).innerText()).trim())
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Порівняти', exact: true })
      .first()
      .click()
    await expect(
      page
        .getByRole('main')
        .getByRole('button', { name: /У порівнянні/ })
        .first(),
    ).toBeVisible()
  }
  // Both are kept in this browser; the floating «Порівняти (2)» opens them
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('bh-compare') || '[]').length))
    .toBe(2)
  await page.getByRole('link', { name: 'Порівняти (2)' }).click()
  await page.waitForURL(/\/compare\?ids=\d+,\d+/)
  const table = page.getByRole('table')
  for (const title of titles)
    await expect(table.getByRole('button', { name: `Прибрати: ${title}` })).toBeVisible()
  // Each column has its buy button
  await expect(
    table
      .getByRole('button', { name: 'У кошик' })
      .or(table.getByRole('link', { name: 'Обрати варіант' })),
  ).toHaveCount(2)

  const rows = table.getByRole('rowheader')
  const all = await rows.count()
  expect(all).toBeGreaterThan(2)
  const diff = page.getByRole('switch', { name: 'Лише відмінності' })
  if (await diff.count()) {
    await diff.check({ force: true })
    await expect.poll(() => rows.count()).toBeLessThan(all)
    await diff.uncheck({ force: true })
    await expect.poll(() => rows.count()).toBe(all)
  }

  await table.getByRole('button', { name: `Прибрати: ${titles[0]}` }).click()
  await page.waitForURL(/\/compare\?ids=\d+$/)
  await expect(table.getByRole('button', { name: /^Прибрати: / })).toHaveCount(1)
  await expect(table.getByRole('button', { name: `Прибрати: ${titles[1]}` })).toBeVisible()
})
