// Side-by-side comparison of a reference Shopify store and this storefront, section by section, at the same
// widths: each pair becomes one PNG (reference left, ours right, labelled), and a table prints each pair's
// heights and its first heading's font/size/weight so differences show as numbers too. For copying a look
// exactly instead of "by eye". Uses playwright-core + system Chrome; the dev server must be running.
//
//   node scripts/compare.mjs "/=/" "/collections/all=/shop" "/products/chitosan-plus=/products/chitosan-plus"
//   node scripts/compare.mjs --widths 390 --only hero,trust "/=/"
//
//   --ref <url>        reference store (default https://bioharmony-demo.myshopify.com), storefront password --password (1)
//   --base <url>       this storefront (default http://localhost:3000)
//   --widths 1440,390  viewport widths
//   --only a,b         only pairs whose reference or our section name contains one of these
//   --out <dir>        where the PNGs go (default <tmp>/payload-shop-compare)
// Sections: reference = .shopify-section elements with height (popups and drawers have none);
// ours = elements with data-section (header, blocks, footer), or main's children where a page has none.
// Pairs are matched in page order, so a missing section shows up as a shift in the names.
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const VALUED = ['--ref', '--base', '--widths', '--out', '--password', '--only']
const pairs = args
  .filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]))
  .map((a) => a.replace(/[A-Za-z]:\/.*?\/Git(?=\/|$)/g, ''))
  .map((a) => a.split(/=(.*)/s).slice(0, 2))
if (!pairs.length) pairs.push(['/', '/'])

const ref = opt('--ref', 'https://bioharmony-demo.myshopify.com')
const base = opt('--base', 'http://localhost:3000')
const password = opt('--password', '1')
const widths = opt('--widths', '1440,390').split(',').map(Number)
const only = opt('--only', '')?.split(',').filter(Boolean) ?? []
const out = opt('--out', join(tmpdir(), 'payload-shop-compare'))
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})

async function settle(page) {
  // Popups that open on their own (promo, spin wheel, cookie banner) would cover the sections.
  await page.addStyleTag({
    content:
      '[id*="__promo"],[id*="__wheel"],[id*="__cookie"],dialog,[class*="cookie"]{display:none!important}' +
      'nextjs-portal{display:none!important}',
  })
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) {
      scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 100))
    }
    scrollTo(0, 0)
  })
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(500)
}

// Name, handle and the first heading's style of every section, in page order.
const collect = (page, mode) =>
  page.evaluate((mode) => {
    const style = (el) => {
      const h = el.querySelector('h1, h2, h3')
      if (!h || !h.getBoundingClientRect().height) return ''
      const c = getComputedStyle(h)
      return `${c.fontFamily.split(',')[0].replace(/"/g, '')} ${c.fontSize}/${c.lineHeight} ${c.fontWeight}`
    }
    let els
    if (mode === 'ref') {
      els = [...document.querySelectorAll('.shopify-section')].map((e) => [
        e,
        e.id.split('__').pop() || e.id,
      ])
    } else {
      const tagged = [...document.querySelectorAll('[data-section]')].filter(
        (e) => !e.parentElement.closest('[data-section]'),
      )
      const main = document.querySelector('main')
      const inMain = tagged.some((e) => main?.contains(e))
      els = []
      for (const e of tagged)
        if (!main?.contains(e) && main?.compareDocumentPosition(e) & 2)
          els.push([e, e.dataset.section])
      if (inMain) {
        for (const e of tagged) if (main.contains(e)) els.push([e, e.dataset.section])
      } else {
        for (const e of main?.children ?? [])
          els.push([
            e,
            e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : ''),
          ])
      }
      for (const e of tagged)
        if (!main?.contains(e) && main?.compareDocumentPosition(e) & 4)
          els.push([e, e.dataset.section])
    }
    return els
      .filter(
        ([e]) =>
          e.getBoundingClientRect().height > 4 && e.checkVisibility({ visibilityProperty: true }),
      )
      .map(([e, name], i) => {
        e.setAttribute('data-compare', String(i))
        return { i, name, h: Math.round(e.getBoundingClientRect().height), heading: style(e) }
      })
  }, mode)

for (const width of widths) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 900 },
    colorScheme: 'light',
  })
  await context.addInitScript(() => localStorage.setItem('payload-theme', 'light'))
  const refPage = await context.newPage()
  await refPage.goto(`${ref}/password`)
  const pw = refPage.locator('input[type=password]')
  if (await pw.count()) {
    await pw.first().fill(password)
    await pw.first().press('Enter')
    await refPage.waitForLoadState('networkidle')
  }
  const ourPage = await context.newPage()
  const sheet = await context.newPage()

  for (const [refPath, ourPath] of pairs) {
    await refPage.goto(ref + refPath, { waitUntil: 'networkidle', timeout: 120000 })
    await ourPage.goto(base + (ourPath ?? refPath), { waitUntil: 'networkidle', timeout: 180000 })
    await Promise.all([settle(refPage), settle(ourPage)])
    const [a, b] = [await collect(refPage, 'ref'), await collect(ourPage, 'ours')]
    const n = Math.max(a.length, b.length)
    const slug = (refPath.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'home') + `-${width}`
    console.log(`\n${refPath} ⇄ ${ourPath}  @${width}px   (reference | ours)`)
    for (let i = 0; i < n; i++) {
      const [ra, rb] = [a[i], b[i]]
      if (only.length && !only.some((o) => ra?.name.includes(o) || rb?.name.includes(o))) continue
      const shot = async (page, s) =>
        s
          ? await page
              .locator(`[data-compare="${s.i}"]`)
              .screenshot({ animations: 'disabled', timeout: 15000 })
              .then((b) => b.toString('base64'))
              .catch(() => null)
          : null
      const [ia, ib] = [await shot(refPage, ra), await shot(ourPage, rb)]
      const cell = (img, s, who) =>
        `<figure><figcaption>${who}: ${s ? `${s.name} · ${s.h}px · ${s.heading || '—'}` : '(none)'}</figcaption>${img ? `<img src="data:image/png;base64,${img}">` : ''}</figure>`
      await sheet.setViewportSize({ width: width * 2 + 48, height: 600 })
      await sheet.setContent(
        `<style>body{margin:0;padding:12px;display:flex;gap:24px;align-items:flex-start;background:#999;font:13px system-ui}
         figure{margin:0;width:${width}px}figcaption{background:#222;color:#fff;padding:4px 8px}img{display:block;width:${width}px}</style>
         ${cell(ia, ra, 'REF')}${cell(ib, rb, 'OURS')}`,
      )
      const file = join(out, `${slug}-${String(i).padStart(2, '0')}-${ra?.name ?? 'none'}.png`)
      await sheet.screenshot({ path: file, fullPage: true })
      console.log(
        `${String(i).padStart(2)}  ${(ra?.name ?? '—').padEnd(14)} ${String(ra?.h ?? '').padStart(5)}  ${(ra?.heading ?? '').padEnd(28)} | ` +
          `${(rb?.name ?? '—').padEnd(15)} ${String(rb?.h ?? '').padStart(5)}  ${rb?.heading ?? ''}`,
      )
      console.log(`    ${file}`)
    }
  }
  await context.close()
}
await browser.close()
