// Demo «Відео (Reels)» for the home page (called by scripts/seed-demo.ts; re-runnable). There are no real shop
// videos, so short vertical clips are made from the products' own photos: 720×1280 WebM, ~7.5 s, three photos with
// a slow zoom / pan and cross-fades, a «hook» sticker like in Reels. They are recorded in the system Chrome
// (playwright-core: a canvas → MediaRecorder, no ffmpeg needed) into data/demo-videos (git-ignored; made once,
// reused), with a JPEG of the first frame as the poster. Then they are uploaded to Media (found by file name, so
// a re-run doesn't duplicate them) and the «Відео» block is put on the home page after the bundle / quiz teaser.
// Without Chrome the block is seeded with posters only (they get a slow zoom on the site). Two of the clips also go
// into their product's gallery as the 2nd item (GALLERY_VIDEO; earlier video rows are replaced, so re-runnable).
// When the shop has its own films (BioHarmony's brand videos imported from Shopify, found by their Media alt) they
// are used instead, in the block's «wide» 16:9 format: no photo collages, a poster from a good frame of each film
// (a Chrome screenshot of its video player, data/demo-videos/film-<id>.jpg), each with a product of that brand.
// Payload Local API, node:fs, node:url, playwright-core.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Payload, RequestContext } from 'payload'

type Spec = { slug: string; title: string; caption: string; hook: string; photos: number[] }

const SPECS: Spec[] = [
  {
    slug: 'plyamovyvidnyk-sprei-dlia-starykh-plam',
    title: 'Старі плями — до і після',
    caption: 'Пшикнули, почекали 5 хвилин — і в прання',
    hook: 'Пляма, якій 2 роки 😱',
    photos: [0, 3, 5],
  },
  {
    slug: 'kolagen-active-morskyi-kolagen',
    title: 'Мій ранковий ритуал',
    caption: 'Один стік у воду — і день починається правильно',
    hook: 'Колаген щоранку ☀️',
    photos: [0, 2, 4],
  },
  {
    slug: 'healthy-detox-box',
    title: 'Що в коробці детоксу',
    caption: '7 днів, усе вже розкладено по днях',
    hook: 'Розпаковка Detox Box',
    photos: [0, 1, 3],
  },
  {
    slug: 'eko-nabir-chysta-kukhnia',
    title: 'Чиста кухня без хімії',
    caption: 'Посуд, плита й овочі — один набір',
    hook: 'Кухня за 10 хвилин ✨',
    photos: [0, 2, 6],
  },
  {
    slug: 'mix-protein-control-shake',
    title: 'Сніданок за хвилину',
    caption: 'Шейкер, вода, 2 мірні ложки — готово',
    hook: 'Коли нема часу на сніданок',
    photos: [0, 2, 4],
  },
  {
    slug: 'dennyi-krem-age-control',
    title: 'Крем зблизька',
    caption: 'Легка текстура, не лишає плівки',
    hook: 'Текстура, яку хочеться торкнутись',
    photos: [0, 2, 4],
  },
]

/** The shop's own 16:9 films (Media alt from the Shopify import) → product, card text, the poster frame (0–1). */
const FILMS: {
  alt: string
  slug: string
  title: string
  caption: string
  at: number
  gallery?: boolean
}[] = [
  {
    alt: 'Натуральна косметика',
    slug: 'dennyi-krem-age-control',
    title: 'White Mandarin: догляд щодня',
    caption: 'Рослинні формули для обличчя й тіла — легкі текстури без плівки',
    at: 0.85,
    gallery: true,
  },
  {
    alt: 'Екологічні засоби для дому',
    slug: 'eko-nabir-chysta-kukhnia',
    title: 'Green Max: чистий дім',
    caption: 'Еко-засоби, якими спокійно миють поруч із дітьми',
    at: 0.5,
    gallery: true,
  },
  {
    alt: 'Нутрієнти для щоденного балансу',
    slug: 'mix-protein-control-shake',
    title: 'PRO HEALTHY: баланс щодня',
    caption: 'Протеїн, вітаміни й омега — у зручному форматі',
    at: 0.15,
  },
  {
    alt: 'Два заводи в Києві',
    slug: 'proroshcheni-zerna-styky',
    title: 'Добра їжа: пророщені зерна',
    caption: 'Сніданок, який дає енергію до обіду',
    at: 0.85,
  },
  {
    alt: 'Система для здорових зубів',
    slug: 'zubna-pasta-z-hidroksyapatytom-kaltsiiu',
    title: 'BIOX: посмішка всієї родини',
    caption: 'Пасти з гідроксиапатитом кальцію — для дорослих і дітей',
    at: 0.5,
  },
  {
    alt: 'З 2004 року — про свідоме споживання',
    slug: 'immune-formula',
    title: 'CHOICE PHYTO: з 2004 року',
    caption: 'Фітокомплекси з українських трав — виробництво в Києві',
    at: 0.5,
  },
]

/** Products that also get their clip inside the product gallery (2nd item). */
const GALLERY_VIDEO = ['kolagen-active-morskyi-kolagen', 'dennyi-krem-age-control']

const SECONDS = 7.5
const OUT = path.resolve(process.cwd(), 'data/demo-videos')

type Made = { video: string | null; poster: string | null }

/** Records the clips that are missing on disk; returns the files per slug (null where it failed). */
async function makeClips(
  jobs: { spec: Spec; images: string[] }[],
  log: (m: string) => void,
): Promise<Record<string, Made>> {
  const out: Record<string, Made> = {}
  const todo = jobs.filter((j) => !fs.existsSync(path.join(OUT, `demo-reel-${j.spec.slug}.webm`)))
  for (const j of jobs) {
    const v = path.join(OUT, `demo-reel-${j.spec.slug}.webm`)
    const p = path.join(OUT, `demo-reel-${j.spec.slug}.jpg`)
    out[j.spec.slug] = { video: fs.existsSync(v) ? v : null, poster: fs.existsSync(p) ? p : null }
  }
  if (!todo.length) return out
  let chromium: typeof import('playwright-core').chromium
  try {
    ;({ chromium } = await import('playwright-core'))
  } catch {
    log('demo videos: playwright-core is missing — posters only')
    return out
  }
  fs.mkdirSync(OUT, { recursive: true })
  let browser
  try {
    browser = await chromium.launch({ channel: 'chrome' })
  } catch {
    log('demo videos: no system Chrome — posters only')
    return out
  }
  try {
    const page = await browser.newPage()
    await page.setContent(
      '<html><body style="margin:0;background:#000"><canvas id="c" width="720" height="1280"></canvas></body></html>',
    )
    // The TS runner may wrap functions in its __name helper, which the page doesn't have
    await page.evaluate('window.__name = (f) => f')
    for (const j of todo) {
      const data = j.images.map((file) => {
        const ext = path.extname(file).slice(1).toLowerCase()
        return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs.readFileSync(file).toString('base64')}`
      })
      const res = await page.evaluate(record, { images: data, hook: j.spec.hook, seconds: SECONDS })
      const v = path.join(OUT, `demo-reel-${j.spec.slug}.webm`)
      const p = path.join(OUT, `demo-reel-${j.spec.slug}.jpg`)
      fs.writeFileSync(v, Buffer.from(res.video, 'base64'))
      fs.writeFileSync(p, Buffer.from(res.poster.split(',')[1], 'base64'))
      out[j.spec.slug] = { video: v, poster: p }
      log(`demo video recorded: ${j.spec.slug} (${Math.round(fs.statSync(v).size / 1024)} KB)`)
    }
  } finally {
    await browser.close()
  }
  return out
}

/** Runs in the page: draws the clip on the canvas while MediaRecorder records it. */
async function record({
  images,
  hook,
  seconds,
}: {
  images: string[]
  hook: string
  seconds: number
}) {
  const canvas = document.getElementById('c') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  const W = canvas.width
  const H = canvas.height
  const imgs = await Promise.all(
    images.map(
      (src) =>
        new Promise<HTMLImageElement>((ok, fail) => {
          const i = new Image()
          i.onload = () => ok(i)
          i.onerror = fail
          i.src = src
        }),
    ),
  )
  const seg = seconds / imgs.length
  const fade = 0.6
  const ease = (x: number) => x * x * (3 - 2 * x)

  const drawPhoto = (img: HTMLImageElement, k: number, local: number, alpha: number) => {
    // Cover the frame, zoom 1 → 1.14 and drift sideways (alternating per photo)
    const p = Math.min(1, Math.max(0, local / (seg + fade)))
    const base = Math.max(W / img.width, H / img.height)
    const s = base * (1 + 0.14 * ease(p))
    const w = img.width * s
    const h = img.height * s
    const drift = (k % 2 ? -1 : 1) * (w - W) * 0.25 * (ease(p) - 0.5)
    ctx.globalAlpha = alpha
    ctx.drawImage(img, (W - w) / 2 + drift, (H - h) / 2 - h * 0.02 * p, w, h)
    ctx.globalAlpha = 1
  }

  const wrap = (text: string, max: number) => {
    const words = text.split(' ')
    const lines: string[] = []
    let line = ''
    for (const w of words) {
      const t = line ? `${line} ${w}` : w
      if (ctx.measureText(t).width > max && line) {
        lines.push(line)
        line = w
      } else line = t
    }
    if (line) lines.push(line)
    return lines
  }

  const drawHook = (t: number) => {
    const a = Math.min(1, t / 0.5)
    ctx.font = '700 50px "Segoe UI", system-ui, sans-serif'
    const lines = wrap(hook, 560)
    const lh = 62
    const padX = 34
    const padY = 22
    const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2
    const height = lines.length * lh + padY * 2
    const x = (W - width) / 2
    const y = H * 0.2 + (1 - ease(a)) * 30
    ctx.globalAlpha = a
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 28)
    ctx.fill()
    ctx.fillStyle = '#1c2a1d'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y + padY + lh * i + lh / 2))
    ctx.globalAlpha = 1
  }

  const frame = (t: number) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    imgs.forEach((img, k) => {
      const start = k * seg
      const local = t - start
      if (local < 0 || local > seg + fade) return
      const alpha = k === 0 ? 1 : Math.min(1, local / fade)
      drawPhoto(img, k, local, alpha)
    })
    // A soft shade top and bottom (the site puts text there)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, 'rgba(0,0,0,0.18)')
    g.addColorStop(0.35, 'rgba(0,0,0,0)')
    g.addColorStop(0.7, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.25)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    drawHook(t)
  }

  // The poster: the first frame with the sticker fully in
  frame(0.6)
  const poster = canvas.toDataURL('image/jpeg', 0.82)

  const stream = canvas.captureStream(30)
  const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm'
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1_200_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const done = new Promise<void>((ok) => (rec.onstop = () => ok()))
  rec.start(250)
  const t0 = performance.now()
  await new Promise<void>((ok) => {
    const id = setInterval(() => {
      const t = (performance.now() - t0) / 1000
      frame(Math.min(t, seconds))
      if (t >= seconds) {
        clearInterval(id)
        ok()
      }
    }, 1000 / 30)
  })
  rec.stop()
  await done
  const buf = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000)
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return { video: btoa(bin), poster }
}

/** A Media doc for a local file, found by its file name (uploaded once). */
async function mediaFor(payload: Payload, file: string, alt: string) {
  const filename = path.basename(file)
  const { docs } = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (docs[0]) return docs[0].id
  const doc = await payload.create({
    collection: 'media',
    data: { alt },
    filePath: file,
    overrideAccess: true,
  })
  return doc.id
}

/** Poster JPEGs for the films (made once): seek the film in Chrome's own player and screenshot the frame. */
async function filmPosters(
  files: { id: number; file: string; at: number }[],
  log: (m: string) => void,
) {
  const out = new Map<number, string>()
  const todo = files.filter((f) => !fs.existsSync(path.join(OUT, `film-${f.id}.jpg`)))
  for (const f of files) if (!todo.includes(f)) out.set(f.id, path.join(OUT, `film-${f.id}.jpg`))
  if (!todo.length) return out
  try {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch({ channel: 'chrome' })
    try {
      fs.mkdirSync(OUT, { recursive: true })
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
      for (const f of todo) {
        await page.goto(pathToFileURL(f.file).href)
        await page.waitForFunction('(document.querySelector("video")?.readyState ?? 0) >= 1')
        await page.evaluate(`(async () => { const v = document.querySelector('video'); v.pause(); v.controls = false;
          v.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover;margin:0';
          v.currentTime = v.duration * ${f.at}; await new Promise((r) => (v.onseeked = r)) })()`)
        await page.waitForTimeout(300)
        const jpg = path.join(OUT, `film-${f.id}.jpg`)
        await page.screenshot({ path: jpg, type: 'jpeg', quality: 82 })
        out.set(f.id, jpg)
      }
    } finally {
      await browser.close()
    }
  } catch (e) {
    log(`film posters: ${(e as Error).message} — the films show their first frame`)
  }
  return out
}

/** The home block from the shop's own films; null when the shop has fewer than 3 of them. */
async function filmItems(payload: Payload, log: (m: string) => void) {
  const mediaDir = path.resolve(process.cwd(), 'public/media')
  const found: { spec: (typeof FILMS)[number]; media: number; file: string; product: number }[] = []
  for (const spec of FILMS) {
    const { docs } = await payload.find({
      collection: 'media',
      where: { and: [{ alt: { equals: spec.alt } }, { mimeType: { like: 'video' } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const m = docs[0]
    const file = m?.filename ? path.join(mediaDir, m.filename) : null
    if (!m || !file || !fs.existsSync(file)) continue
    const { docs: ps } = await payload.find({
      collection: 'products',
      where: { slug: { equals: spec.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    if (!ps[0]) continue
    found.push({ spec, media: m.id, file, product: ps[0].id })
  }
  if (found.length < 3) return null
  const posters = await filmPosters(
    found.map((f) => ({ id: f.media, file: f.file, at: f.spec.at })),
    log,
  )
  const items: Film[] = []
  for (const f of found) {
    const posterFile = posters.get(f.media)
    const poster = posterFile ? await mediaFor(payload, posterFile, f.spec.title) : undefined
    items.push({
      title: f.spec.title,
      caption: f.spec.caption,
      product: f.product,
      video: f.media,
      ...(poster ? { poster } : {}),
      gallery: !!f.spec.gallery,
    })
  }
  return items
}

type Film = {
  title: string
  caption: string
  product: number
  video: number
  poster?: number
  gallery: boolean
}

export async function seedDemoVideos(payload: Payload, context: RequestContext) {
  const log = (m: string) => payload.logger.info(m)
  const films = await filmItems(payload, log)
  if (films) return seedFilms(payload, context, films)
  const mediaDir = path.resolve(process.cwd(), 'public/media')
  const jobs: { spec: Spec; images: string[]; product: number; imageIds: number[] }[] = []
  for (const spec of SPECS) {
    const { docs } = await payload.find({
      collection: 'products',
      where: { slug: { equals: spec.slug } },
      limit: 1,
      depth: 1,
      overrideAccess: true,
      select: { gallery: true },
    })
    const p = docs[0]
    if (!p) continue
    const gallery = (p.gallery ?? [])
      .map((g) => (g.image && typeof g.image === 'object' ? g.image : null))
      .filter((m) => !!m?.filename)
    const picked = spec.photos.map((i) => gallery[i] ?? gallery[0]).filter(Boolean)
    const images = picked
      .map((m) => path.join(mediaDir, m!.filename!))
      .filter((f) => fs.existsSync(f))
    if (!images.length) continue
    jobs.push({ spec, images, product: p.id, imageIds: picked.map((m) => m!.id) })
  }
  if (!jobs.length) return 'demo videos: no products found'

  const made = await makeClips(jobs, log)
  const items = []
  for (const j of jobs) {
    const m = made[j.spec.slug]
    const video = m?.video ? await mediaFor(payload, m.video, j.spec.title) : null
    const poster = m?.poster ? await mediaFor(payload, m.poster, j.spec.title) : j.imageIds[0]
    items.push({
      title: j.spec.title,
      caption: j.spec.caption,
      product: j.product,
      ...(video ? { video } : {}),
      poster,
    })
  }

  if (
    !(await putOnHome(payload, context, {
      format: 'vertical',
      text: 'Короткі відео від нас і покупців — тисніть, щоб купити те, що в кадрі.',
      items,
    }))
  )
    return 'demo videos: no home page'
  const withVideo = items.filter((i) => 'video' in i).length

  // The same clips as the 2nd item of the product's own gallery (a row with a video; its image is the cover)
  let inGallery = 0
  for (const slug of GALLERY_VIDEO) {
    const j = jobs.find((x) => x.spec.slug === slug)
    const it = items.find((x) => x.product === j?.product)
    if (!j || !it || !('video' in it)) continue
    const { docs } = await payload.find({
      collection: 'products',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { gallery: true },
    })
    const rows = (docs[0]?.gallery ?? [])
      .filter((g) => !g.video)
      .map((g) => ({ image: g.image, variantOption: g.variantOption }))
    rows.splice(Math.min(1, rows.length), 0, { image: it.poster, video: it.video } as never)
    await payload.update({
      collection: 'products',
      id: j.product,
      data: { gallery: rows } as never,
      overrideAccess: true,
      context,
    })
    inGallery++
  }
  return `demo videos: ${items.length} on the home page (${withVideo} with video), ${inGallery} in product galleries`
}

/** Puts the «Відео» block on the home page (in place of an earlier one, else after the bundle / quiz teaser). */
async function putOnHome(
  payload: Payload,
  context: RequestContext,
  block: { format: 'vertical' | 'wide'; text: string; items: unknown[] },
) {
  const { docs: homes } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const home = homes[0]
  if (!home) return false
  const old = (home.layout ?? []).findIndex((b) => b.blockType === 'shortVideos')
  const layout = (home.layout ?? []).filter((b) => b.blockType !== 'shortVideos')
  const after =
    ['bundleTeaser', 'quizTeaser', 'stories']
      .map((t) => layout.findIndex((b) => b.blockType === t))
      .find((i) => i >= 0) ?? -1
  const at = old >= 0 ? old : after >= 0 ? after + 1 : layout.length
  layout.splice(at, 0, { blockType: 'shortVideos', heading: 'Дивіться в дії', ...block } as never)
  await payload.update({
    collection: 'pages',
    id: home.id,
    data: { layout, _status: 'published' } as never,
    overrideAccess: true,
    context,
  })
  return true
}

/** The films version: the wide block, and the films flagged «gallery» as the 2nd item of their product's gallery
 *  (the photo reels are taken out of the galleries they were put in before). */
async function seedFilms(payload: Payload, context: RequestContext, films: Film[]) {
  const items = films.map(({ gallery: _gallery, ...i }) => i)
  const text =
    'Як створюють те, що ви купуєте, — відео від брендів. Товар із кадру — одним натиском.'
  if (!(await putOnHome(payload, context, { format: 'wide', text, items })))
    return 'demo videos: no home page'
  const inGalleryOf = new Map(films.filter((f) => f.gallery).map((f) => [f.product, f]))
  const { docs } = await payload.find({
    collection: 'products',
    where: { or: [{ slug: { in: GALLERY_VIDEO } }, { id: { in: [...inGalleryOf.keys()] } }] },
    limit: 20,
    depth: 0,
    overrideAccess: true,
    select: { gallery: true },
  })
  let inGallery = 0
  for (const p of docs) {
    const rows = (p.gallery ?? [])
      .filter((g) => !g.video)
      .map((g) => ({ image: g.image, variantOption: g.variantOption }))
    const f = inGalleryOf.get(p.id)
    if (f) {
      rows.splice(Math.min(1, rows.length), 0, {
        image: f.poster ?? rows[0]?.image,
        video: f.video,
      } as never)
      inGallery++
    }
    await payload.update({
      collection: 'products',
      id: p.id,
      data: { gallery: rows } as never,
      overrideAccess: true,
      context,
    })
  }
  return `demo videos: ${items.length} brand films on the home page (wide), ${inGallery} in product galleries`
}
