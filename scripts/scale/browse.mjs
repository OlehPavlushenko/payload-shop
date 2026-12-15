// Scale test: a buyer's walk in a real browser on the scale server (:3300, 10k products), phone 390 and desktop 1440.
// Times what the server bench can't see: the page's load in the browser, the filters (phone sheet / sidebar, a
// purpose, a brand, the price slider), «Показати ще» up to the cap, the header search, product → cart → checkout.
// Records per step: ms, DOM nodes, JS heap, bytes transferred; screenshots and the table → data/scale/browse/.
// Run: node scripts/scale/browse.mjs [base=http://localhost:3300]. Uses @playwright/test (system Chrome).
import { mkdirSync, writeFileSync } from 'node:fs'

import { chromium } from '@playwright/test'

const base = process.argv[2] || 'http://localhost:3300'
const out = 'data/scale/browse'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome' })
const results = []

async function walk(device) {
  const phone = device === 'phone'
  const context = await browser.newContext(
    phone
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 } },
  )
  // As the smoke tests (tests/smoke/fixtures): the cookie banner answered and the −10% popup already seen
  await context.addInitScript(() => {
    try {
      localStorage.setItem('bh-subscribed', '1')
      localStorage.setItem(
        'bh-cookie-consent',
        JSON.stringify({ analytics: false, marketing: false, preferences: false, at: Date.now() }),
      )
      sessionStorage.setItem('bh-popup-shown', '1')
    } catch {}
  })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  let bytes = 0
  page.on('response', async (r) => {
    const len = Number(r.headers()['content-length'] || 0)
    bytes += len
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))

  const metrics = async () => {
    const { metrics: m } = await cdp.send('Performance.getMetrics')
    const get = (n) => m.find((x) => x.name === n)?.value ?? 0
    return { dom: get('Nodes'), heapMb: Math.round(get('JSHeapUsedSize') / 1048576) }
  }
  const step = async (label, fn) => {
    bytes = 0
    const t = performance.now()
    let ok = true
    let note = ''
    try {
      note = (await fn()) || ''
    } catch (e) {
      ok = false
      note = String(e.message).split('\n')[0].slice(0, 140)
    }
    const ms = Math.round(performance.now() - t)
    const m = await metrics().catch(() => ({ dom: 0, heapMb: 0 }))
    const row = { device, label, ms, ok, ...m, kb: Math.round(bytes / 1024), note }
    results.push(row)
    console.log(
      `${device.padEnd(7)} ${label.padEnd(34)} ${ok ? '  ' : '✗ '}${String(ms).padStart(6)} мс  DOM ${String(m.dom).padStart(6)}  heap ${String(m.heapMb).padStart(4)} MB  ${String(row.kb).padStart(6)} KB  ${note}`,
    )
    await page
      .screenshot({
        path: `${out}/${device}-${results.length}-${label.replace(/[^\p{L}\d]+/gu, '-')}.png`,
      })
      .catch(() => {})
  }
  const visibleCards = () =>
    page.evaluate(
      () => [...document.querySelectorAll('main article')].filter((e) => e.offsetParent).length,
    )
  const cardsReady = () =>
    page.waitForFunction(
      () => [...document.querySelectorAll('main article')].some((e) => e.offsetParent),
      null,
      { timeout: 30000 },
    )
  const count = async () => {
    const text = await page
      .getByRole('main')
      .getByText(/^\d[\d\s ]* товар/)
      .first()
      .innerText()
    return Number(text.replace(/[^\d].*$/s, '').replace(/\D/g, ''))
  }

  await step('Каталог /shop (load)', async () => {
    await page.goto(base + '/shop', { waitUntil: 'load' })
    await cardsReady()
    return `${await count()} товарів`
  })

  await step('Фільтр: призначення', async () => {
    const before = await count()
    if (phone) {
      await page.getByRole('button', { name: /^Фільтри/ }).click()
      const sheet = page.getByRole('dialog')
      await sheet.waitFor()
      const options = await sheet.getByRole('button').count()
      await sheet
        .getByRole('button', { name: /Енергія/ })
        .first()
        .click()
      const show = sheet.getByRole('button', { name: /^Показати \d+/ })
      await page
        .waitForFunction(
          (n) => !document.querySelector('[role=dialog]')?.textContent?.includes(`Показати ${n} `),
          before,
        )
        .catch(() => {})
      const left = (await show.innerText()).replace(/\D/g, '')
      await show.click()
      await page.waitForURL(/purpose=/)
      await page.waitForFunction((n) => !document.body.innerText.includes(`${n} товар`), before)
      return `шторка: ${options} кнопок, «Показати ${left}» → ${await count()}`
    }
    const side = page.getByRole('complementary', { name: 'Фільтри' })
    const options = await side.getByRole('button').count()
    await side
      .getByRole('button', { name: /Енергія/ })
      .first()
      .click()
    await page.waitForURL(/purpose=/)
    await page.waitForFunction((n) => !document.body.innerText.includes(`${n} товар`), before)
    return `панель: ${options} кнопок → ${await count()}`
  })

  await step('Фільтр: бренд', async () => {
    const before = await count()
    const scope = phone
      ? page.getByRole('dialog')
      : page.getByRole('complementary', { name: 'Фільтри' })
    if (phone) await page.getByRole('button', { name: /^Фільтри/ }).click()
    const brand = scope
      .getByRole('button', { name: /\(\d+\)|\d+$/ })
      .filter({ hasNotText: /Енергія/ })
    const n = await brand.count()
    await brand.nth(Math.min(12, n - 1)).click()
    if (phone) {
      await page.waitForTimeout(300)
      await scope.getByRole('button', { name: /^Показати \d+/ }).click()
    }
    await page.waitForFunction((x) => !document.body.innerText.includes(`${x} товар`), before, {
      timeout: 15000,
    })
    return `→ ${await count()}`
  })

  await step('Ціна: повзунок', async () => {
    await page.goto(base + '/shop', { waitUntil: 'load' })
    await cardsReady()
    const before = await count()
    if (phone) await page.getByRole('button', { name: /^Фільтри/ }).click()
    const range = (phone ? page.getByRole('dialog') : page).locator('input[type=range]').first()
    await range.waitFor({ state: 'attached' })
    await range.focus()
    for (let i = 0; i < 15; i++) await range.press('ArrowRight')
    if (phone) {
      await page.waitForTimeout(400)
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Показати \d+/ })
        .click()
    }
    await page.waitForURL(/min=|max=/, { timeout: 15000 })
    await page.waitForFunction((x) => !document.body.innerText.includes(`${x} товар`), before, {
      timeout: 15000,
    })
    return `${page.url().split('?')[1]} → ${await count()}`
  })

  await step('Сортування за ціною', async () => {
    await page.goto(base + '/shop?sort=price', { waitUntil: 'load' })
    await cardsReady()
    return ''
  })

  await page.goto(base + '/shop', { waitUntil: 'load' })
  await cardsReady()
  for (let i = 1; i <= 20; i++) {
    const more = page
      .getByRole('main')
      .getByRole('link', { name: /^Показати ще/ })
      .or(page.getByRole('main').getByRole('button', { name: /^Показати ще/ }))
      .filter({ visible: true })
    if (!(await more.count())) {
      await step(`«Показати ще» — кінець (${i - 1})`, async () => {
        const cards = await visibleCards()
        const hint = await page.getByText(/звузьте вибір/).count()
        return `${cards} карток на сторінці${hint ? ', підказка «звузьте вибір»' : ''}`
      })
      break
    }
    await step(`«Показати ще» №${i}`, async () => {
      const cards = await visibleCards()
      await more.first().click()
      await page.waitForFunction(
        (n) =>
          [...document.querySelectorAll('main article')].filter((e) => e.offsetParent).length > n,
        cards,
        { timeout: 20000 },
      )
      return `${await visibleCards()} карток`
    })
    if (!results.at(-1).ok) break
  }

  await step('Прокрутка до низу (FPS)', async () => {
    const r = await page.evaluate(async () => {
      let frames = 0
      let worst = 0
      let last = performance.now()
      let run = true
      const tick = (t) => {
        frames++
        worst = Math.max(worst, t - last)
        last = t
        if (run) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      const t0 = performance.now()
      const h = document.body.scrollHeight
      for (let y = 0; y < h; y += 600) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 16))
      }
      run = false
      const secs = (performance.now() - t0) / 1000
      return { fps: Math.round(frames / secs), worst: Math.round(worst) }
    })
    return `${r.fps} к/с, найдовший кадр ${r.worst} мс`
  })

  await step('Пошук у шапці «крем»', async () => {
    await page.goto(base + '/blog', { waitUntil: 'load' })
    if (phone) await page.getByRole('button', { name: /Пошук/ }).first().click()
    const box = page
      .getByRole('combobox', { name: 'Пошук товарів' })
      .or(page.getByRole('searchbox'))
      .first()
    await box.click()
    const t = performance.now()
    await box.pressSequentially('крем', { delay: 60 })
    await page
      .getByRole('region', { name: /^Товари · \d+/ })
      .first()
      .waitFor({ timeout: 15000 })
    const found = await page
      .getByRole('region', { name: /^Товари · \d+/ })
      .first()
      .getAttribute('aria-label')
    return `${found}; від останньої літери ${Math.round(performance.now() - t - 240)} мс`
  })

  await step('Сторінка пошуку', async () => {
    await page.goto(base + '/search?q=' + encodeURIComponent('сироватка'), { waitUntil: 'load' })
    await cardsReady()
    return ''
  })

  await step('Товар → у кошик', async () => {
    await page.goto(base + '/shop', { waitUntil: 'load' })
    await cardsReady()
    await page.getByRole('main').getByRole('article').nth(3).getByRole('link').first().click()
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    // Read before the cart opens: an open drawer hides the page from the accessibility tree
    const title = await page.getByRole('heading', { level: 1 }).first().textContent()
    if (phone) {
      // The bottom bar «Швидка покупка» shows once the buy box is scrolled past
      await page.mouse.wheel(0, 1400)
      await page
        .getByRole('region', { name: 'Швидка покупка' })
        .getByRole('button', { name: 'У кошик' })
        .click()
      await page.getByRole('dialog', { name: 'Додано в кошик' }).waitFor()
    } else {
      await page
        .getByRole('main')
        .getByRole('button', { name: 'У кошик', exact: true })
        .first()
        .click()
      await page.getByRole('dialog', { name: /^Кошик \(\d+\)/ }).waitFor()
    }
    return title
  })

  await step('Оформлення /checkout', async () => {
    await page.goto(base + '/checkout', { waitUntil: 'load' })
    await page
      .getByRole('textbox', { name: /Телефон/ })
      .first()
      .waitFor()
    return ''
  })

  if (errors.length) console.log(`${device}: помилки сторінки:`, [...new Set(errors)].slice(0, 5))
  results.push({ device, label: 'pageErrors', errors: [...new Set(errors)] })
  await context.close()
}

await walk('phone')
await walk('desktop')
await browser.close()
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2))
