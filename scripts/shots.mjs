// Screenshots of storefront pages at desktop and phone width (light and dark), flagging what a look
// should catch: JS errors, a page wider than the screen, images that didn't load. Uses playwright-core
// with the system Chrome (CHROME_PATH or its default Windows place). The dev server must be running.
//
//   node scripts/shots.mjs / /shop /products/tshirt
//   node scripts/shots.mjs --full --dark --widths 1440,390 /
//   node scripts/shots.mjs --click "[aria-label='Відкрити кошик']" /
//
//   --base <url>      default http://localhost:3000
//   --widths 1440,390 viewport widths (heights 900 and 844)
//   --full            the whole page, not the first screen (scrolls through first so lazy images load)
//   --dark            also shoot the dark theme
//   --click <css>     click it before shooting (repeatable)
//   --out <dir>       where the PNGs go (default: <tmp>/payload-shop-shots)
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const many = (name) => args.flatMap((a, i) => (args[i - 1] === name ? [a] : []))
const VALUED = ['--base', '--widths', '--click', '--out']
// (Git Bash turns /shop into C:/Program Files/Git/shop: back to the path)
const paths = args
  .filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]))
  .map((a) => a.replace(/^[A-Za-z]:\/.*?\/Git(?=\/|$)/, '') || '/')
if (!paths.length) paths.push('/')

const base = opt('--base', 'http://localhost:3000')
const widths = opt('--widths', '1440,390').split(',').map(Number)
const full = args.includes('--full')
const themes = args.includes('--dark') ? ['light', 'dark'] : ['light']
const clicks = many('--click')
const out = opt('--out', join(tmpdir(), 'payload-shop-shots'))
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})

for (const theme of themes) {
  for (const width of widths) {
    const context = await browser.newContext({
      colorScheme: theme,
      viewport: { width, height: width < 768 ? 844 : 900 },
      deviceScaleFactor: 1,
    })
    // The template's theme switch reads localStorage; set it to match.
    await context.addInitScript((t) => localStorage.setItem('payload-theme', t), theme)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    for (const path of paths) {
      errors.length = 0
      await page.goto(base + path, { waitUntil: 'networkidle', timeout: 180000 })
      for (const css of clicks) {
        // A thing already gone (a dismissed banner on the next page) is skipped
        const ok = await page
          .locator(css)
          .first()
          .click({ timeout: 5000 })
          .then(
            () => true,
            () => false,
          )
        if (ok) await page.waitForTimeout(600)
      }
      await page.waitForTimeout(400)
      if (full) {
        // Scroll through so lazy images load, then back to the top.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) {
            scrollTo(0, y)
            await new Promise((r) => setTimeout(r, 120))
          }
          scrollTo(0, 0)
        })
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(300)
      }
      const notes = await page.evaluate(() => {
        const n = []
        const sw = document.documentElement.scrollWidth
        if (sw > innerWidth + 1) n.push(`wider than screen: ${sw}px > ${innerWidth}px`)
        const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0)
        if (broken.length) n.push(`${broken.length} broken image(s)`)
        return n
      })
      const name = `${path.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'home'}-${width}-${theme}.png`
      await page.screenshot({ path: join(out, name), fullPage: full })
      const problems = [...notes, ...errors.map((e) => `JS error: ${e}`)]
      console.log(`${join(out, name)}${problems.length ? '\n  ! ' + problems.join('\n  ! ') : ''}`)
    }
    await context.close()
  }
}
await browser.close()
