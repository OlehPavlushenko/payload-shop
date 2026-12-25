// Lemika's short vertical clips for the «Відео» block, made of the shop's own photo series (a toy taken apart step by
// step): each photo slowly zooms and melts into the next. They stand in until the owner gives the original Instagram
// videos (docs/ROADMAP «Lemika»). Frames by sharp, WebM by the ffmpeg that comes with Playwright (or FFMPEG=<path>);
// without ffmpeg there are no clips and the block shows the photos with a slow zoom. A clip already in Media is
// reused by its name. Used by ./index.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import type { Payload } from 'payload'
import sharp from 'sharp'

import type { Filled } from './catalogue'

const W = 540
const H = 960
const FPS = 24
/** Frames a photo stays, and frames it melts into the next one. */
const STAY = 40
const MELT = 9

/** The photos in the order of the game. */
const SERIES: { slug: string; photos: number[]; title: string; caption: string }[] = [
  {
    slug: 'ovochi-na-hryadtsi-3d-igrashka',
    photos: [0, 3, 4, 5, 2, 1],
    title: 'Збираємо врожай',
    caption: 'Морква, редиска й броколі ростуть у грядці й дістаються по одній',
  },
  {
    slug: '3d-kukurudza-dlia-dytiachoi-kukhni',
    photos: [0, 5, 4, 3, 1, 2],
    title: 'Кукурудза на кільця',
    caption: 'Знімаємо верхівку, розбираємо на кільця — і складаємо знову',
  },
  {
    slug: 'varenyky-ta-pelmeni',
    photos: [0, 1, 2, 3, 4],
    title: 'Варимо вареники',
    caption: 'З коробки — у каструлю, а потім на тарілку',
  },
  {
    slug: 'sorter-kolorovi-hvyntyky',
    photos: [0, 1, 2],
    title: 'Який гвинтик сюди пасує?',
    caption: 'Добираємо за кольором і розміром, закручуємо',
  },
  {
    slug: 'morkvyana-hryadka-3d-igrashka',
    photos: [0, 1, 2],
    title: 'Морквяна грядка',
    caption: 'Посадили, виростили, зібрали',
  },
  {
    slug: 'yabluko-sorter-3d',
    photos: [0, 1, 2],
    title: 'Яблуко-сортер',
    caption: 'Збираємо яблуко з частинок',
  },
]

function ffmpegPath() {
  if (process.env.FFMPEG) return process.env.FFMPEG
  const home = path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'ms-playwright')
  const dir = existsSync(home) && readdirSync(home).find((d) => d.startsWith('ffmpeg'))
  const exe = dir && readdirSync(path.join(home, dir)).find((f) => f.startsWith('ffmpeg'))
  return exe ? path.join(home, dir, exe) : null
}

async function makeClip(ffmpeg: string, files: string[]) {
  // Twice the size: the zoom moves by half a pixel instead of jumping by a whole one
  const photos = await Promise.all(
    files.map((f) =>
      sharp(f)
        .rotate()
        .resize(W * 2, H * 2, { fit: 'cover' })
        .removeAlpha()
        .raw()
        .toBuffer(),
    ),
  )
  const frame = (n: number, age: number) => {
    const t = age / (STAY + MELT * 2)
    // Every other photo zooms out
    const zoom = 1 + 0.1 * (n % 2 ? 1 - t : t)
    const w = Math.round((W * 2) / zoom)
    const h = Math.round((H * 2) / zoom)
    return sharp(photos[n], { raw: { width: W * 2, height: H * 2, channels: 3 } })
      .extract({ left: Math.round(W - w / 2), top: Math.round(H - h / 2), width: w, height: h })
      .resize(W, H)
  }
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lemika-clip-'))
  const out = path.join(dir, 'clip.webm')
  try {
    const frames: Buffer[] = []
    for (let n = 0; n < photos.length; n++) {
      for (let i = 0; i < STAY + MELT; i++) {
        let picture = frame(n, i + MELT)
        // The last photo melts into the first: the clip plays on a loop
        if (i >= STAY) {
          const next = await frame((n + 1) % photos.length, i - STAY)
            .ensureAlpha((i - STAY + 1) / (MELT + 1))
            .png({ compressionLevel: 0 })
            .toBuffer()
          picture = sharp(await picture.png({ compressionLevel: 0 }).toBuffer()).composite([
            { input: next },
          ])
        }
        frames.push(await picture.jpeg({ quality: 92 }).toBuffer())
      }
    }
    // Playwright's ffmpeg reads files only (no pipe): the frames go in as one file of JPEGs
    const input = path.join(dir, 'frames.mjpeg')
    writeFileSync(input, Buffer.concat(frames))
    const before = `-y -loglevel error -f image2pipe -c:v mjpeg -r ${FPS} -i`.split(' ')
    const after = '-c:v libvpx-vp9 -b:v 900k -deadline good -cpu-used 5 -pix_fmt yuv420p'.split(' ')
    execFileSync(ffmpeg, [...before, input, ...after, out])
    return readFileSync(out)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export async function fillClips(payload: Payload, c: Filled) {
  const ffmpeg = ffmpegPath()
  if (!ffmpeg) console.log('no ffmpeg: the videos stay photos')
  const items = []
  for (const s of SERIES) {
    const name = `video-${s.slug}.webm`
    const { docs } = await payload.find({
      collection: 'media',
      where: { filename: { equals: name } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    let video = docs[0]?.id ?? null
    if (!video && ffmpeg) {
      const files = await Promise.all(
        s.photos.map(async (n) => {
          const photo = await payload.findByID({
            collection: 'media',
            id: c.photoOf(s.slug, n)!,
            depth: 0,
            overrideAccess: true,
          })
          return `${process.env.FILES_DIR}/public/media/${photo.filename}`
        }),
      )
      const data = await makeClip(ffmpeg, files)
      const doc = await payload.create({
        collection: 'media',
        overrideAccess: true,
        data: { alt: s.title },
        file: { data, name, size: data.length, mimetype: 'video/webm' },
      })
      video = doc.id
    }
    items.push({
      video,
      poster: c.photoOf(s.slug, s.photos[0]),
      title: s.title,
      caption: s.caption,
      product: c.id(s.slug),
    })
  }
  return items
}
export type Clips = Awaited<ReturnType<typeof fillClips>>
