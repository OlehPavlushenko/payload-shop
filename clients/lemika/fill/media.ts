// Lemika's own pictures: the logo, a site icon cut from it, the brand drawing, the owner's photo and posters (../assets,
// from the old site), and the hero slides made here with sharp: the drawing on a sky background, wide crops of product
// photos (the shop's photos are portrait). A file already in Media is reused by its name. Used by ./index.
import { readFileSync } from 'node:fs'
import type { Payload } from 'payload'
import sharp from 'sharp'

import type { Filled } from './catalogue'

const ASSETS = 'clients/lemika/assets'

const HEART =
  'M0 30C-34 6-46-10-46-28c0-15 11-25 24-25 10 0 18 5 22 14 4-9 12-14 22-14 13 0 24 10 24 25C46-10 34 6 0 30z'
const heart = (x: number, y: number, size: number, colour: string, turn: number) =>
  `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" d="${HEART}" fill="${colour}"/>`

/** The owner's cut-out photo as a sticker: a white outline on soft circles and hearts in the logo's colours (4:5). The
 * photo itself isn't retouched. Every step is its own pipeline: sharp runs extend and blur in its own order. */
async function portrait(photo: Buffer) {
  const W = 1200
  const H = 1500
  const pad = 40
  const figure = await sharp(photo)
    .ensureAlpha()
    .trim({ threshold: 1 })
    .resize({ height: 1330 })
    .png()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = figure.info
  const padded = await sharp(figure.data)
    .extend({
      top: pad,
      left: pad,
      right: pad,
      bottom: pad,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()
  const shape = await sharp(padded).extractChannel(3).png().toBuffer()
  const wide = await sharp(shape).blur(9).png().toBuffer()
  const hard = await sharp(wide).linear(14, -60).png().toBuffer()
  const mask = await sharp(hard).blur(1.2).extractChannel(0).raw().toBuffer()
  const size = { width: width + 2 * pad, height: height + 2 * pad }
  const outline = await sharp({ create: { ...size, channels: 3, background: '#ffffff' } })
    .joinChannel(mask, { raw: { ...size, channels: 1 } })
    .png()
    .toBuffer()
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#ffdbe7"/><stop offset="1" stop-color="#fff1e3"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="600" cy="690" r="500" fill="#ffffff" opacity=".55"/>
    <circle cx="1090" cy="190" r="190" fill="#ffe9ad" opacity=".9"/>
    <circle cx="90" cy="420" r="150" fill="#bcd6ff" opacity=".8"/>
    <circle cx="1130" cy="1130" r="210" fill="#d2ecc0" opacity=".85"/>
    <circle cx="60" cy="1370" r="230" fill="#ffc4d8" opacity=".75"/>
    ${heart(190, 170, 1.15, '#f4699a', -14)}${heart(1040, 560, 0.8, '#4f8ae0', 12)}${heart(300, 320, 0.5, '#f5b52e', 10)}
  </svg>`
  const left = Math.round((W - width) / 2)
  const top = H - height
  // The outline's lower padding would stick out of the picture
  const cut = await sharp(outline)
    .extract({ left: 0, top: 0, width: size.width, height: height + pad })
    .toBuffer()
  return sharp(Buffer.from(bg))
    .composite([
      { input: cut, left: left - pad, top: top - pad },
      { input: figure.data, left, top },
    ])
    .webp({ quality: 88 })
    .toBuffer()
}

export async function fillMedia(payload: Payload, c: Filled) {
  const save = async (name: string, alt: string, make: () => Promise<Buffer> | Buffer) => {
    const { docs } = await payload.find({
      collection: 'media',
      where: { filename: { equals: name } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (docs[0]) return docs[0].id
    const data = await make()
    const ext = name.split('.').pop()!
    const doc = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt },
      file: { data, name, size: data.length, mimetype: `image/${ext === 'jpg' ? 'jpeg' : ext}` },
    })
    return doc.id
  }
  const asset = (f: string) => readFileSync(`${ASSETS}/${f}`)

  // The drawing (art = its height, null = none) on a sky with soft circles in the logo's colours
  const sky = async (w: number, h: number, art: number | null, x: number) => {
    const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#bcd6ff"/><stop offset="1" stop-color="#eaf3ff"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <circle cx="${w * 0.9}" cy="${h * 0.16}" r="${h * 0.2}" fill="#ffd3e2" opacity=".75"/>
      <circle cx="${w * 0.1}" cy="${h * 0.24}" r="${h * 0.12}" fill="#fff0c4" opacity=".9"/>
      <circle cx="${w * 0.96}" cy="${h * 0.86}" r="${h * 0.15}" fill="#d9efca" opacity=".9"/>
      <circle cx="${w * 0.04}" cy="${h * 0.92}" r="${h * 0.22}" fill="#ffffff" opacity=".6"/>
    </svg>`
    const picture = sharp(Buffer.from(bg))
    if (art) {
      const drawing = await sharp(asset('girls-and-lion.webp')).resize({ height: art }).toBuffer()
      const { width = 0 } = await sharp(drawing).metadata()
      picture.composite([
        { input: drawing, left: Math.round(w * x - width / 2), top: Math.round((h - art) / 2) },
      ])
    }
    return picture.webp({ quality: 88 }).toBuffer()
  }
  // A 3:2 crop of a product's photo; `at` = where its middle is, 0 top – 1 bottom
  const wide = async (slug: string, at: number, n = 0) => {
    const media = await payload.findByID({
      collection: 'media',
      id: c.photoOf(slug, n)!,
      depth: 0,
      overrideAccess: true,
    })
    const file = `${process.env.FILES_DIR}/public/media/${media.filename}`
    const { width = 0, height = 0 } = await sharp(file).metadata()
    const h = Math.round(width / 1.5)
    const top = Math.max(0, Math.min(height - h, Math.round(height * at - h / 2)))
    return sharp(file)
      .extract({ left: 0, top, width, height: h })
      .resize({ width: 1600 })
      .webp({ quality: 86 })
      .toBuffer()
  }

  return {
    logo: await save('lemika-logo-clean.png', 'Lemika', () => asset('logo.png')),
    // The logo's own heart on a sky tile
    favicon: await save('lemika-icon-heart.png', 'Lemika', async () =>
      sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" rx="60" fill="#d5e5ff"/></svg>`,
        ),
      )
        .composite([
          { input: await sharp(asset('logo-heart.png')).resize({ width: 204 }).toBuffer() },
        ])
        .png()
        .toBuffer(),
    ),
    // What a messenger shows for the shop's link
    share: await save('lemika-share.png', 'Lemika — 3D-іграшки', async () =>
      sharp(await sky(1200, 630, null, 0.5))
        .composite([
          { input: await sharp(asset('logo-sticker.png')).resize({ width: 860 }).toBuffer() },
        ])
        .png()
        .toBuffer(),
    ),
    girls: await save('lemika-divchatka-i-lev.webp', 'Дівчатка з левеням, логотип Lemika', () =>
      sky(1200, 1200, 960, 0.5),
    ),
    vika: await save('vika-levchenko-lemika.webp', 'Віка Левченко, засновниця Lemika', () =>
      portrait(asset('vika.webp')),
    ),
    statePayments: await save(
      'derzhavni-vyplaty-4x5.webp',
      'Оплата державними виплатами: «Пакунок малюка», «єЯсла», «Пакунок школяра»',
      // The poster is 3:4, its place on the page 4:5: widen it with its own edge colours
      () =>
        sharp(asset('state-payments.webp'))
          .extend({ left: 36, right: 36, extendWith: 'copy' })
          .webp({ quality: 88 })
          .toBuffer(),
    ),
    blog: await save(
      'divchynka-z-ihrashkamy-lemika.webp',
      'Дитина грається 3D-іграшками Lemika',
      () =>
        // The picture's right half, without the banner's text: cards and the article crop it in different shapes
        sharp(asset('blog-3d-toys.webp'))
          .extract({ left: 962, top: 90, width: 812, height: 610 })
          .resize({ width: 1400 })
          .webp({ quality: 88 })
          .toBuffer(),
    ),
    heroBrand: await save('hero-lemika.webp', 'Lemika: дівчатка з левеням', () =>
      sky(1600, 1067, 900, 0.5),
    ),
    heroBrandPhone: await save('hero-lemika-phone.webp', 'Lemika: дівчатка з левеням', () =>
      sky(1200, 900, 800, 0.5),
    ),
    heroSet: await save('hero-nabir.webp', 'Набір іграшкових продуктів', () =>
      wide('moya-persha-kuhnya', 0.52),
    ),
    heroSorter: await save('hero-sorter.webp', 'Сортер «Кольорові гвинтики»', () =>
      wide('sorter-kolorovi-hvyntyky', 0.6),
    ),
    heroPotion: await save('hero-zillia.webp', 'Набір «Чарівне зілля»', () =>
      wide('dytiachyi-nabir-charivne-zillia-dlia-sensornoyi-gry', 0.5),
    ),
  }
}
export type Brand = Awaited<ReturnType<typeof fillMedia>>
