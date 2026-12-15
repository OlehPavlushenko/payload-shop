// Puts ready photos in front of products' galleries: a folder of files named by product id («10.png», «10.jpg»)
// → each becomes a Media doc (alt = the product's title, file «photo-<slug>.<ext>») and the product's FIRST photo
// (cards, cart, the product page); the old photos stay behind it. Re-runnable: a product whose first photo is already
// that file is skipped; --replace swaps it for the new file. --undo removes these photos from the products again
// (the media stay in «Медіа»). Then drops the storefront caches. Used for the brand packshots (choice.ua) that were
// put on the shop's backdrop; any batch of photos from a brand or a photographer works the same way.
// Run: pnpm photos:apply [folder] [--replace] [--undo]   (default folder data/product-photos)
import config from '@payload-config'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getPayload } from 'payload'

const args = process.argv.slice(2)
const replace = args.includes('--replace')
const undo = args.includes('--undo')
const dir = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'data/product-photos')
const files = fs.readdirSync(dir).filter((f) => /^\d+\.(png|jpe?g|webp)$/i.test(f))
if (!files.length) {
  console.log(`no «<product id>.png|jpg|webp» files in ${dir}`)
  process.exit(0)
}

const payload = await getPayload({ config })
const context = { disableRevalidate: true }
type Row = {
  id?: string | null
  image: number | { id: number }
  video?: unknown
  variantOption?: unknown
}
const idOf = (v: Row['image']) => (typeof v === 'object' ? v.id : v)
let done = 0

for (const f of files) {
  const productId = Number.parseInt(f, 10)
  const product = await payload.findByID({
    collection: 'products',
    id: productId,
    depth: 0,
    disableErrors: true,
  })
  if (!product) {
    console.log(`${f}: no product ${productId}`)
    continue
  }
  const ext = path.extname(f).toLowerCase()
  const filename = `photo-${product.slug}${ext}`
  const gallery = ((product.gallery ?? []) as Row[]).map((r) => ({ ...r, image: idOf(r.image) }))
  const { docs: existing } = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    depth: 0,
    limit: 1,
  })
  const ours = existing[0]?.id

  if (undo) {
    if (!ours || !gallery.some((r) => r.image === ours)) continue
    await payload.update({
      collection: 'products',
      id: productId,
      data: { gallery: gallery.filter((r) => r.image !== ours) } as never,
      context,
    })
    console.log(`${product.title}: removed`)
    done++
    continue
  }
  if (ours && gallery[0]?.image === ours && !replace) {
    console.log(`${product.title}: already first`)
    continue
  }

  // Media keeps the uploaded file's name: copy it under the name we want
  const tmp = path.join(os.tmpdir(), filename)
  fs.copyFileSync(path.join(dir, f), tmp)
  let mediaId = ours
  if (ours && replace) {
    await payload.update({
      collection: 'media',
      id: ours,
      data: { alt: product.title },
      filePath: tmp,
      overwriteExistingFiles: true,
    })
  } else if (!ours) {
    mediaId = (
      await payload.create({ collection: 'media', data: { alt: product.title }, filePath: tmp })
    ).id
  }
  fs.rmSync(tmp, { force: true })

  const rest = gallery.filter((r) => r.image !== mediaId)
  await payload.update({
    collection: 'products',
    id: productId,
    data: { gallery: [{ image: mediaId }, ...rest] } as never,
    context,
  })
  console.log(`${product.title}: first photo set`)
  done++
}
console.log(`products changed: ${done}`)

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ paths: ['/'] }),
}).catch(() => {})
process.exit(0)
