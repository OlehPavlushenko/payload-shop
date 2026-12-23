// Draws public/demo-card.png (1200×630): the picture LinkedIn and messengers show for the demo's link (lib/guest
// DEMO_CARD) — a few words beside fresh screenshots of the storefront and the admin.
//   pnpm demo:shop serve --guest   (in another terminal), then: node scripts/demo-shop/card.mjs [http://localhost:3200]
// Uses playwright-core with the installed Chrome, sharp, src/fonts/Inter-Bold.ttf.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { chromium } from 'playwright-core'
import sharp from 'sharp'

const site = process.argv[2] ?? 'http://localhost:3200'
const root = path.resolve(import.meta.dirname, '../..')
const uri = (type, buf) => `data:${type};base64,${buf.toString('base64')}`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1500, height: 900 },
  deviceScaleFactor: 1,
  locale: 'uk-UA',
})
await page.goto(`${site}/admin/login`)
await page.locator('.shop-guest-login button').first().click()
await page.waitForURL((u) => !u.pathname.includes('login'))
await page.waitForTimeout(2500)
const admin = await page.screenshot()
await page.setViewportSize({ width: 1280, height: 800 })
await page.goto(site)
await page.getByRole('button', { name: 'Прийняти', exact: true }).click()
await page.waitForTimeout(1500)
const store = await page.screenshot()

await page.setViewportSize({ width: 1200, height: 630 })
await page.goto('about:blank')
await page.setContent(`<style>
@font-face{font-family:Shop;src:url(${uri('font/ttf', readFileSync(path.join(root, 'src/fonts/Inter-Bold.ttf')))})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f6f2e9;color:#22301f;font-family:Shop}
div{position:absolute;left:56px;top:0;bottom:0;width:440px;display:flex;flex-direction:column;justify-content:center;gap:24px}
h1{font-size:50px;line-height:1.12;letter-spacing:-.02em}
p{font-size:25px;line-height:1.4;color:#56614f}
span{align-self:flex-start;background:#4a8a42;color:#fff;border-radius:14px;padding:15px 26px;font-size:25px}
img{position:absolute;border-radius:14px;box-shadow:0 20px 50px rgb(40 50 30/.3)}
</style>
<div><h1>Демо магазину: вітрина й адмінка</h1><p>Без реєстрації.<br>Дані вигадані, дивіться все.</p><span>Увійти як гість</span></div>
<img src="${uri('image/png', store)}" style="left:540px;top:46px;width:720px">
<img src="${uri('image/png', admin)}" style="left:620px;top:285px;width:700px">`)
await page.waitForTimeout(500)
await sharp(await page.screenshot())
  .png({ palette: true, quality: 92 })
  .toFile(path.join(root, 'public/demo-card.png'))
await browser.close()
console.log('public/demo-card.png')
