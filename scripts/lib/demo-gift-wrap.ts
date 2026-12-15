// Demo «Зробити подарунком» for the bundle builders (`pnpm seed:demo`, re-runnable): two packaging products —
// «Подарункова коробка» and «Крафтовий пакет зі стрічкою» — with pictures drawn here (SVG → PNG by sharp, on the
// shop's packshot backdrop, so they sit with the other photos), and the Bundles global's gift on (packaging + a free
// card). Both are in their own collection «Подарункове пакування» (a product needs a category). The packaging is an ordinary product: price, stock, receipts and refunds work as for any product.
// Uses the Payload Local API and sharp.
import type { Payload } from 'payload'
import sharp from 'sharp'

const S = 900
const backdrop = `<defs><radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#f7f5ef"/><stop offset="1" stop-color="#e7e3d8"/></radialGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>`

// A kraft box seen slightly from above, with a green ribbon and bow
const BOX = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 900 900">${backdrop}
<g transform="translate(450 500) scale(0.64) translate(-450 -500)">
<ellipse cx="450" cy="742" rx="290" ry="34" fill="#3a3a2e" fill-opacity="0.22" filter="url(#sh)"/>
<path d="M185 400 L450 470 L715 400 L715 690 L450 760 L185 690 Z" fill="#c9a67a"/>
<path d="M450 470 L715 400 L715 690 L450 760 Z" fill="#b8936a"/>
<path d="M170 340 L450 412 L730 340 L730 410 L450 482 L170 410 Z" fill="#d8b98f"/>
<path d="M450 412 L730 340 L730 410 L450 482 Z" fill="#c6a479"/>
<path d="M170 340 L450 268 L730 340 L450 412 Z" fill="#e3c9a2"/>
<path d="M418 420 L482 403 L482 752 L418 768 Z" fill="#3f7a39"/>
<path d="M418 420 L418 768 L450 760 L450 412 Z" fill="#4a8a42"/>
<path d="M285 297 L320 288 L612 380 L577 389 Z" fill="#4a8a42"/>
<path d="M578 297 L615 306 L323 389 L288 380 Z" fill="#3f7a39"/>
<path d="M450 336 C395 270 330 262 336 300 C342 336 410 344 450 336 Z" fill="#4a8a42"/>
<path d="M450 336 C505 270 570 262 564 300 C558 336 490 344 450 336 Z" fill="#3f7a39"/>
<path d="M446 338 C420 372 400 400 384 420 L404 424 L450 346 Z" fill="#3f7a39"/>
<path d="M454 338 C480 372 500 400 516 420 L496 424 L450 346 Z" fill="#2f6a2a"/>
<ellipse cx="450" cy="335" rx="22" ry="16" fill="#2f6a2a"/>
</g>
</svg>`

// A kraft paper bag with a twisted handle and a ribbon bow
const BAG = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 900 900">${backdrop}
<g transform="translate(450 500) scale(0.64) translate(-450 -500)">
<ellipse cx="450" cy="752" rx="230" ry="30" fill="#3a3a2e" fill-opacity="0.22" filter="url(#sh)"/>
<path d="M360 300 C360 190 540 190 540 300" fill="none" stroke="#8a6a45" stroke-width="16" stroke-linecap="round"/>
<path d="M250 300 L650 300 L680 750 L220 750 Z" fill="#c9a67a"/>
<path d="M580 300 L650 300 L680 750 L610 750 Z" fill="#b8936a"/>
<path d="M250 300 L650 300 L644 350 L256 350 Z" fill="#b8936a" opacity="0.55"/>
<path d="M234 520 L666 520 L670 568 L230 568 Z" fill="#4a8a42"/>
<path d="M610 520 L666 520 L670 568 L613 568 Z" fill="#3f7a39"/>
<path d="M450 544 C395 480 330 474 336 512 C342 548 410 552 450 544 Z" fill="#4a8a42"/>
<path d="M450 544 C505 480 570 474 564 512 C558 548 490 552 450 544 Z" fill="#4a8a42"/>
<path d="M444 548 L400 640 L422 642 L450 556 Z" fill="#3f7a39"/>
<path d="M456 548 L500 640 L478 642 L450 556 Z" fill="#2f6a2a"/>
<ellipse cx="450" cy="544" rx="20" ry="15" fill="#2f6a2a"/>
</g>
</svg>`

const WRAPS = [
  {
    slug: 'podarunkova-korobka',
    title: 'Подарункова коробка',
    price: 7900,
    text: 'Крафтова коробка зі стрічкою — готово до вручення',
    svg: BOX,
    file: 'gift-box-v3.png',
  },
  {
    slug: 'kraftovyi-paket-zi-strichkoiu',
    title: 'Крафтовий пакет зі стрічкою',
    price: 3500,
    text: 'Паперовий пакет із ручками й бантом',
    svg: BAG,
    file: 'gift-bag-v3.png',
  },
]

const lexical = (text: string) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: [
      {
        type: 'paragraph',
        format: '' as const,
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        textFormat: 0,
        children: [
          { type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 },
        ],
      },
    ],
  },
})

async function picture(payload: Payload, w: (typeof WRAPS)[number]): Promise<number> {
  // An earlier drawing of this packaging goes (the -v2 file)
  await payload.delete({
    collection: 'media',
    where: { filename: { equals: w.file.replace('-v3', '-v2') } },
    overrideAccess: true,
  })
  const found = await payload.find({
    collection: 'media',
    where: { filename: { equals: w.file } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (found.docs[0]) return found.docs[0].id
  const data = await sharp(Buffer.from(w.svg)).png().toBuffer()
  const doc = await payload.create({
    collection: 'media',
    data: { alt: w.title },
    file: { data, mimetype: 'image/png', name: w.file, size: data.length },
    overrideAccess: true,
  })
  return doc.id
}

/** The packaging products and the Bundles global's gift; returns the products' ids. */
export async function seedGiftWrap(
  payload: Payload,
  context: Record<string, unknown>,
): Promise<number[]> {
  const ids: number[] = []
  // Their own «Добірка» (a collection, outside the menu): every product needs a category
  const cat = await payload.find({
    collection: 'categories',
    where: { slug: { equals: 'podarunkove-pakuvannia' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const category =
    cat.docs[0]?.id ??
    (
      await payload.create({
        collection: 'categories',
        data: {
          title: 'Подарункове пакування',
          slug: 'podarunkove-pakuvannia',
          kind: 'collection',
        } as never,
        overrideAccess: true,
        context,
      })
    ).id
  for (const w of WRAPS) {
    const image = await picture(payload, w)
    const data = {
      title: w.title,
      slug: w.slug,
      generateSlug: false,
      _status: 'published' as const,
      description: lexical(w.text),
      gallery: [{ image }],
      enableVariants: false,
      priceInUAHEnabled: true,
      priceInUAH: w.price,
      inventory: 100,
      // One box per set: «Більше — вигідніше» doesn't apply to packaging
      volume: { mode: 'off' },
      categories: [category],
      meta: { title: w.title, description: w.text, image },
    }
    const found = await payload.find({
      collection: 'products',
      where: { slug: { equals: w.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const doc = found.docs[0]
      ? await payload.update({
          collection: 'products',
          id: found.docs[0].id,
          data: data as never,
          overrideAccess: true,
          context,
        })
      : await payload.create({
          collection: 'products',
          data: data as never,
          overrideAccess: true,
          context,
        })
    ids.push(doc.id)
  }
  await payload.updateGlobal({
    slug: 'bundles',
    data: { gift: { enabled: true, card: true, wraps: ids } } as never,
    overrideAccess: true,
    context,
  })
  return ids
}
