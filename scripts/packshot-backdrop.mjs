// Brand packshots (transparent PNG) → the shop's product photo look: trimmed, centred in 1000×1000 on the warm light
// backdrop (#f7f5ef → #e7e3d8) with a soft contact shadow, so every card in the catalogue looks the same. Input: a
// folder of «<product id>.png» with transparency; output: the same names in another folder, ready for
// `pnpm photos:apply <out>`. Uses sharp. Run: node scripts/packshot-backdrop.mjs <in> <out>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const sharp = createRequire(import.meta.url)('sharp')
const [IN = 'data/packshots', OUT = 'data/product-photos'] = process.argv.slice(2)
const S = 1000
fs.mkdirSync(OUT, { recursive: true })
const backdrop = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs><radialGradient id="g" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#f7f5ef"/><stop offset="1" stop-color="#e7e3d8"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
)
for (const f of fs.readdirSync(IN).filter((f) => f.endsWith('.png'))) {
  const trimmed = await sharp(path.join(IN, f))
    .trim({ threshold: 1 })
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = trimmed.info
  const k = Math.min((S * 0.74) / h, (S * 0.7) / w)
  const W = Math.round(w * k),
    H = Math.round(h * k)
  const prod = await sharp(trimmed.data)
    .resize(W, H, { kernel: 'lanczos3' })
    .sharpen({ sigma: 0.6 })
    .png()
    .toBuffer()
  const left = Math.round((S - W) / 2),
    top = Math.round(S * 0.86 - H)
  const sw = Math.round(W * 0.95),
    sh = Math.round(Math.max(24, W * 0.09))
  const shadow = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><ellipse cx="${S / 2}" cy="${top + H - sh * 0.15}" rx="${sw / 2}" ry="${sh / 2}" fill="#3a3a2e" fill-opacity="0.32"/></svg>`,
    ),
  )
    .blur(14)
    .png()
    .toBuffer()
  await sharp(backdrop)
    .composite([{ input: shadow }, { input: prod, left, top }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, f))
}
console.log('done', fs.readdirSync(OUT).length)
