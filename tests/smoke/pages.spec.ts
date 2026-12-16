// Smoke 8 — pages (desktop): 404 for a missing address, /sitemap.xml, /robots.txt and /llms.txt answer, the five marketplace feeds are
// well-formed XML with offers, /blog lists posts, a page without its own picture shares the drawn card (/og).
import { expect, test } from './fixtures'

test('missing page answers 404', async ({ page }) => {
  const res = await page.goto('/no-such-page-smoke')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Такої сторінки немає' })).toBeVisible()
})

test('a page without its own picture shares the shop card', async ({ request }) => {
  const html = await (await request.get('/blog')).text()
  const url = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1]?.replace(/&amp;/g, '&')
  expect(url).toContain('/og?t=')
  const card = await request.get(new URL(url!).pathname + new URL(url!).search)
  expect(card.status()).toBe(200)
  expect(card.headers()['content-type']).toBe('image/png')
  // Somebody else's text is not drawn
  expect((await request.get('/og?t=Hack&h=0000000000000000')).status()).toBe(404)
})

test('sitemap.xml and robots.txt', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  const xml = await sitemap.text()
  expect(xml).toContain('<urlset')
  expect(xml).toContain('/products/')

  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  expect(await robots.text()).toMatch(/Sitemap:\s*\S+sitemap\.xml/)

  // The shop for AI search: sections with links, delivery and payment
  const llms = await request.get('/llms.txt')
  expect(llms.status()).toBe(200)
  const text = await llms.text()
  expect(text).toMatch(/^# /)
  expect(text).toContain('/catalog/')
  expect(text).toContain('## Доставка й оплата')
})

test('marketplace feeds are valid XML with products', async ({ page, request }) => {
  await page.goto('/robots.txt')
  for (const [file, item] of [
    ['google', 'item'],
    ['meta', 'item'],
    ['rozetka', 'offer'],
    ['prom', 'offer'],
    ['hotline', 'item'],
  ]) {
    const res = await request.get(`/feeds/${file}.xml`)
    expect(res.status(), file).toBe(200)
    const xml = await res.text()
    // The browser's XML parser: a parse error gives a <parsererror> document
    const found = await page.evaluate(
      ([text, tag]) => {
        const doc = new DOMParser().parseFromString(text, 'application/xml')
        return doc.getElementsByTagName('parsererror').length
          ? -1
          : doc.getElementsByTagName(tag).length
      },
      [xml, item],
    )
    expect(found, file).toBeGreaterThan(0)
  }
})

test('blog lists posts', async ({ page }) => {
  await page.goto('/blog')
  await expect(page.getByRole('heading', { level: 1, name: 'Блог' })).toBeVisible()
  const posts = page.getByRole('main').getByRole('article')
  await expect(posts.first()).toBeVisible()
  expect(await posts.count()).toBeGreaterThan(0)
})
