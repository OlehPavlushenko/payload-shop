// Smoke — the page's speed is measured for a real visitor and counted once when they leave (components/SpeedTrack →
// POST /next/track → speed_stats), by kind of page and device; a bot isn't counted, bad numbers are dropped.
// Leaves the page for real (a made-up «hidden» event isn't trusted by web-vitals) and reads the counters from the
// copy's database. Uses ./fixtures, node:sqlite.
import { DatabaseSync } from 'node:sqlite'

import { SMOKE_DB } from './env'
import { expect, isPhone, test } from './fixtures'

/** Openings counted so far for a kind of page and device, by metric. The other tests' browsers are «Headless»: bots. */
function counted(page: string, device: string): Record<string, number> {
  const db = new DatabaseSync(SMOKE_DB, { readOnly: true })
  const rows = db
    .prepare(
      'SELECT metric, sum(n) n FROM speed_stats WHERE page = ? AND device = ? GROUP BY metric',
    )
    .all(page, device) as { metric: string; n: number }[]
  db.close()
  return Object.fromEntries(rows.map((r) => [r.metric, r.n]))
}
const PERSON =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36'

test('the speed of an opened page is counted once, when the visitor leaves', async ({
  page: given,
  playwright,
  baseURL,
}) => {
  const device = isPhone(given) ? 'phone' : 'desktop'
  // Its own browser: a page being left sends with the browser's own name, not the one a test context sets
  const browser = await playwright.chromium.launch({
    channel: 'chrome',
    args: [`--user-agent=${PERSON}`],
  })
  const page = await browser.newPage({ viewport: given.viewportSize() })
  const before = counted('catalog', device)
  const added = (m: string) => (counted('catalog', device)[m] ?? 0) - (before[m] ?? 0)
  await page.goto(`${baseURL}/shop`)
  // The measuring code comes when the browser is idle
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(3500)
  expect(added('LCP')).toBe(0)
  await page.goto('about:blank')
  await expect.poll(() => added('LCP')).toBe(1)
  expect(added('TTFB')).toBe(1)
  expect(added('CLS')).toBe(1)
  await browser.close()
})

test('the counter takes good numbers and quietly drops the rest', async ({ page, request }) => {
  // Its own kind of page per width, so the two runs don't count each other
  const [kind, device] = isPhone(page) ? ['other', 'phone'] : ['other', 'desktop']
  const before = counted(kind, device).LCP ?? 0
  const good = { type: 'speed', metric: 'LCP', value: 1800, page: kind, device }
  const send = async (event: object, agent = PERSON) => {
    const r = await request.post('/next/track', {
      headers: { 'user-agent': agent },
      data: { events: [event] },
    })
    expect(r.status()).toBe(204)
  }
  await send(good)
  await send(good, 'Googlebot/2.1')
  await send({ ...good, metric: "LCP'); DROP TABLE speed_stats;--" })
  await send({ ...good, value: 'NaN' })
  await send({ ...good, value: -5 })
  await send({ ...good, page: 'secret' })
  expect(counted(kind, device).LCP).toBe(before + 1)
})
