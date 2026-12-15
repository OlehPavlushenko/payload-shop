// Demo buyer photos for `pnpm seed:demo` (DEMO ONLY): attaches 1–2 of a product's own photos to a few published demo
// reviews (e-mails @demo.local), so the product page shows «Фото покупців» and the «З фото» chip in the demo. The
// files are copies of the product images, named demo-review-*; re-running removes the old ones first. A real shop
// gets buyers' photos through the review form. Payload Local API, node:fs.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Payload, RequestContext } from 'payload'

import type { Media } from '@/payload-types'

export async function seedReviewPhotos(
  payload: Payload,
  context: RequestContext,
  domain = '@demo.local',
) {
  // Old demo photos (their reviews were just re-created)
  await payload.delete({
    collection: 'review-photos',
    where: { filename: { like: 'demo-review-' } },
    overrideAccess: true,
    context,
  })

  const { docs: reviews } = await payload.find({
    collection: 'reviews',
    where: {
      and: [
        { email: { like: domain } },
        { status: { equals: 'approved' } },
        { rating: { greater_than_equal: 4 } },
      ],
    },
    sort: 'id',
    limit: 200,
    depth: 0,
    overrideAccess: true,
    select: { product: true },
  })
  // One review per product, the first 6 products that have at least two photos of their own
  const seen = new Set<number>()
  let done = 0
  for (const r of reviews) {
    if (done >= 6) break
    const pid = typeof r.product === 'object' && r.product ? r.product.id : (r.product as number)
    if (seen.has(pid)) continue
    seen.add(pid)
    const product = await payload.findByID({
      collection: 'products',
      id: pid,
      depth: 1,
      overrideAccess: true,
      select: { title: true, gallery: true },
    })
    const files = (product.gallery ?? [])
      .map((g) => g.image)
      .filter((m): m is Media => !!m && typeof m === 'object' && !!m.filename)
      .slice(1, done % 2 ? 3 : 2)
      .map((m) => path.resolve(process.cwd(), 'public/media', m.filename!))
      .filter((f) => existsSync(f))
    if (!files.length) continue
    const photos: number[] = []
    for (const [i, filePath] of files.entries()) {
      const ext = path.extname(filePath).toLowerCase()
      const data = readFileSync(filePath)
      const photo = await payload.create({
        collection: 'review-photos',
        overrideAccess: true,
        context,
        data: { alt: `Фото покупця: ${product.title}`, public: false },
        // A clear demo name, so the next run can find and replace them
        file: {
          data,
          name: `demo-review-${r.id}-${i + 1}${ext}`,
          mimetype: ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg',
          size: data.length,
        },
      })
      photos.push(photo.id)
    }
    await payload.update({
      collection: 'reviews',
      id: r.id,
      overrideAccess: true,
      context,
      data: { photos: photos.map((photo) => ({ photo })) },
    })
    done++
  }
  return done
}
