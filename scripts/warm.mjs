// Warms a freshly started shop so the first buyers don't wait: walks the storefront from the home page by its own
// links (same host; no admin, api, account, cart or checkout pages; no query strings), renders each page once (ISR
// pages get cached), and asks the image optimizer for every /_next/image copy the pages use (src, and from a srcset the
// widths browsers pick: thumbnails 96 / 256, cards 384, phones 640 / 750 / 828 / 1080 / 1200 (a 412 px 1.75× phone takes
// 750, a 3× one 1200 — the first product photo is the page's LCP), AVIF — what browsers ask for), so a 1-core VPS encodes them now and not on a buyer's first visit.
// Usage: node scripts/warm.mjs [base=http://127.0.0.1:3000] [--pages=400]. Plain Node 20+ (fetch), no dependencies.
// Run by deploy/update.sh in the background after the health check; safe to run any time (only GET requests).
const base = (
  process.argv.slice(2).find((a) => !a.startsWith('--')) || 'http://127.0.0.1:3000'
).replace(/\/$/, '')
const maxPages = Number(process.argv.find((a) => a.startsWith('--pages='))?.split('=')[1] || 400)
// From a srcset only the widths phones (2–3× screens) and desktops actually pick; a plain src up to 1200 (next/image puts its largest 3840 copy in src, which browsers with srcset never use)
const PICKED = new Set([96, 256, 384, 640, 750, 828, 1080, 1200])
const SKIP =
  /^\/(admin|api|next|_next|account|login|logout|register|create-account|forgot-password|reset-password|checkout|cart|review|subscription|coming-soon|feeds|bundle\/together-)/
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 shop-warm'

const seen = new Set(['/'])
const queue = ['/']
const images = new Set()
let pages = 0
let failed = 0
const started = Date.now()

const decode = (s) => s.replace(/&amp;/g, '&')

function collect(html) {
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
    const path = decode(m[1])
    if (
      seen.size >= maxPages ||
      seen.has(path) ||
      SKIP.test(path) ||
      /\.[a-z0-9]{2,4}$/i.test(path)
    )
      continue
    seen.add(path)
    queue.push(path)
  }
  for (const m of html.matchAll(/(?:src|srcSet|srcset|href)="([^"]*\/_next\/image\?[^"]*)"/g)) {
    const parts = decode(m[1]).split(',')
    for (const part of parts) {
      const url = part.trim().split(/\s+/)[0]
      const w = Number(new URL(url, base).searchParams.get('w'))
      if (url.startsWith('/_next/image') && w && (parts.length === 1 ? w <= 1200 : PICKED.has(w)))
        images.add(url)
    }
  }
}

async function get(path, accept) {
  try {
    const res = await fetch(base + path, {
      headers: { 'user-agent': UA, accept },
      signal: AbortSignal.timeout(120_000),
    })
    const body = accept.startsWith('text') ? await res.text() : (await res.arrayBuffer(), '')
    if (!res.ok) failed++
    return body
  } catch {
    failed++
    return ''
  }
}

// Pages two at a time (rendering is CPU work on the same single core)
let active = 0
async function pageWorker() {
  while (queue.length || active) {
    if (!queue.length) {
      await new Promise((r) => setTimeout(r, 100)) // the other worker may still find new links
      continue
    }
    const path = queue.shift()
    active++
    const html = await get(path, 'text/html')
    pages++
    collect(html)
    active--
  }
}
await Promise.all([pageWorker(), pageWorker()])

const list = [...images]
let done = 0
async function imageWorker() {
  while (list.length) {
    await get(list.shift(), 'image/avif,image/webp,image/*,*/*;q=0.8')
    done++
  }
}
await Promise.all([imageWorker(), imageWorker()])

console.log(
  `warm: ${pages} pages, ${done} images, ${failed} failed, ${Math.round((Date.now() - started) / 1000)} s`,
)
