// One-off content fix: the «До / після» block of «Денний крем Age Control» showed two tall Shopify story frames (an
// ad poster and a hair close-up) under «Крем і результат». It becomes an honest «Упаковка / Текстура» pair: the
// product's own packshot (its first photo) and a free Unsplash photo of the cream texture (Kelsey Curtis, Unsplash
// License, prepared square in data/block-photos/age-control-texture.jpg). Finds the product by slug (ids differ between
// the local and the server DB); re-running reuses the uploaded texture. Uses the Payload Local API.
// Then asks the running storefront to drop the cached product page (POST /next/revalidate).
// Run: PAYLOAD_PUSH=false pnpm payload run scripts/compare-photos.ts
import fs from 'node:fs'
import path from 'node:path'
import { getPayload } from 'payload'

import config from '@payload-config'

const SLUG = 'dennyi-krem-age-control'
const FILE = path.resolve('data/block-photos/age-control-texture.jpg')
const ALT = 'Текстура денного крему Age Control'

const payload = await getPayload({ config })
const { docs } = await payload.find({
  collection: 'products',
  where: { slug: { equals: SLUG } },
  depth: 0,
  limit: 1,
  draft: false,
})
const product = docs[0]
if (!product) throw new Error(`no product ${SLUG}`)

const pack = product.gallery?.[0]?.image
const packId = typeof pack === 'object' ? pack?.id : pack
if (!packId) throw new Error('the product has no first photo')

const found = await payload.find({
  collection: 'media',
  where: { alt: { equals: ALT } },
  limit: 1,
  depth: 0,
})
let textureId = found.docs[0]?.id
if (!textureId) {
  if (!fs.existsSync(FILE)) throw new Error(`missing ${FILE}`)
  const doc = await payload.create({
    collection: 'media',
    data: { alt: ALT },
    file: {
      data: fs.readFileSync(FILE),
      mimetype: 'image/jpeg',
      name: 'age-control-texture.jpg',
      size: fs.statSync(FILE).size,
    },
  })
  textureId = doc.id
}

let changed = 0
const layout = (product.layout ?? []).map((b) => {
  if (b.blockType !== 'beforeAfter') return b
  changed++
  return {
    ...b,
    heading: 'Упаковка і *текстура*',
    before: packId,
    after: textureId,
    beforeLabel: 'Упаковка',
    afterLabel: 'Текстура',
    start: 50,
    caption: 'Потягніть повзунок, щоб побачити текстуру крему.',
  }
})
if (!changed) throw new Error('no «До / після» block on the product')

await payload.update({
  collection: 'products',
  id: product.id,
  data: { layout },
  context: { changeSource: { kind: 'system', note: 'Фото блоку «До / після»' } },
})
console.log(
  `product ${product.id}: ${changed} block(s) → packshot ${packId} / texture ${textureId}`,
)
// A script has no Next server around it: ask the running storefront to drop the cached product page
const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ paths: [`/products/${SLUG}`] }),
}).catch(() => {})
process.exit(0)
