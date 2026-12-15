// Preview pictures for the admin's block chooser («+ Додати блок»): shoots each block where the demo shop
// uses it (the [data-section=<slug>] element RenderBlocks puts around it) at 1200 px, takes its top part in
// the chooser's 3:2 frame and saves public/block-previews/<slug>.webp (sharp). Block configs point to these
// files with imageURL. Uses playwright-core with the system Chrome; the dev server must be running.
//
//   node scripts/block-previews.mjs                 every block below
//   node scripts/block-previews.mjs faq stories     only these
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE_URL ?? 'http://localhost:3000'
const OUT = join(process.cwd(), 'public', 'block-previews')
const W = 600
const H = 400

// block slug → [page, section selector, what to hide for the shot] (a block missing here keeps Payload's default picture)
const LP = '/catalog/start-box'
const BLOCKS = {
  heroSlider: ['/'],
  trustBar: ['/'],
  categoryTiles: ['/'],
  brands: ['/'],
  postsList: ['/'],
  faq: ['/'],
  reviewsWall: ['/'],
  stories: ['/', null, '[data-section="heroSlider"]'], // its circles ride over the hero: hide that
  shortVideos: ['/'],
  productList: ['/'],
  quizTeaser: ['/', '[data-section="quizBundle"] .container > :nth-child(1)'],
  bundleTeaser: ['/', '[data-section="quizBundle"] .container > :nth-child(2)'],
  content: ['/return-policy'],
  imageFeatures: ['/delivery-and-payment'],
  pageHeader: ['/contact'],
  contact: ['/contact'],
  imageText: ['/about-us'],
  stats: ['/about-us'],
  timeline: ['/uniq'],
  promoGrid: ['/certificates'],
  richTextBlock: ['/certificates'],
  categoryIndex: ['/categories'],
  offerHero: [LP],
  comparison: [LP],
  invite: [LP],
  leadForm: [LP],
  catalogGrid: [LP, '[data-section="catalog"]'],
  selfCheck: [LP],
  savingsCalc: [LP],
  formats: [LP],
  ladder: [LP],
  mentor: [LP],
  fitCheck: [LP],
}

const only = process.argv.slice(2)
const wanted = Object.entries(BLOCKS).filter(([slug]) => !only.length || only.includes(slug))
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})
const context = await browser.newContext({
  viewport: { width: 1200, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
  reducedMotion: 'reduce',
})
await context.addInitScript(() => localStorage.setItem('payload-theme', 'light'))
const page = await context.newPage()

const byPage = Map.groupBy(wanted, ([, [path]]) => path)
const missing = []
for (const [path, blocks] of byPage) {
  await page.goto(BASE + path, { waitUntil: 'load', timeout: 180000 })
  // No sticky header, floating buttons or popups over the shot
  await page.addStyleTag({
    content: `[data-section="header"],[data-section="announcements"],.fixed,[role="dialog"],nextjs-portal{display:none!important}
      *{animation:none!important;transition:none!important}.reveal,[data-reveal]{opacity:1!important;transform:none!important}`,
  })
  // Scroll through once so lazy images load
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(800)

  for (const [slug, [, selector, hide]] of blocks) {
    const el = page.locator(selector ?? `[data-section="${slug}"]`).first()
    if (!(await el.count())) {
      missing.push(`${slug} (${path})`)
      continue
    }
    if (hide)
      await page
        .locator(hide)
        .first()
        .evaluate((n) => (n.style.visibility = 'hidden'))
    await el.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    const box = await el.boundingBox()
    const scrollY = await page.evaluate(() => window.scrollY)
    // Only the content column (the page margins would just shrink the picture), with a little air
    let inner = await el
      .locator('.container')
      .first()
      .boundingBox()
      .catch(() => null)
    // A low strip (stories, the trust bar): only as wide as what is in it, so it isn't a thin line in the frame
    if (box.height < box.width * 0.35) {
      inner = await el.evaluate((node) => {
        const rects = [...node.querySelectorAll('img, svg, p, span, h2, h3, a, button')]
          .map((n) => n.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
        const left = Math.min(...rects.map((r) => r.left))
        const right = Math.max(...rects.map((r) => r.right))
        const top = Math.min(...rects.map((r) => r.top))
        const bottom = Math.max(...rects.map((r) => r.bottom))
        return rects.length ? { x: left, y: top, width: right - left, height: bottom - top } : null
      })
    }
    const x = inner ? Math.max(0, inner.x - 16) : box.x
    const width = inner ? Math.min(box.width, inner.width + 32) : box.width
    // The top of the section in a 3:2 frame (a short section is kept whole; a strip: its content, which may
    // stick out above the section, like the stories over the hero)
    const top = inner?.height ? Math.min(box.y, inner.y - 16) : box.y
    const height = inner?.height
      ? inner.y + inner.height + 16 - top
      : Math.min(box.height, Math.round((width * H) / W))
    const png = await page.screenshot({
      clip: { x, y: top + scrollY, width, height },
      fullPage: true,
    })
    await sharp(png)
      .resize(W, H, { fit: 'contain', background: '#f5f4ef' })
      .webp({ quality: 78 })
      .toFile(join(OUT, `${slug}.webp`))
    if (hide)
      await page
        .locator(hide)
        .first()
        .evaluate((n) => (n.style.visibility = ''))
    console.log('ok', slug)
  }
}
await browser.close()
if (missing.length) console.log('not found:', missing.join(', '))
