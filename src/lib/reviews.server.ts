// A buyer's review from the product page (server only): checks the form, keeps it «На перевірці» (Reviews), marks
// «Підтверджена покупка» only when it is proven — the order's review link, or a signed-in buyer whose account e-mail
// placed an order with that product (a typed e-mail proves nothing: the managers' alert only says it matches an
// order, a manager may tick it by hand) — and tells the managers in Telegram.
// Up to 3 photos (JPEG / PNG / WebP, ≤ 4 MB each, resized in the browser) go to ReviewPhotos — hidden until the
// review is published. At most 5 reviews an hour from one address. From the «Відгук після отримання» page (`order` =
// the signed reference, lib/reviewAsk.server) the review is verified at once, takes the order's e-mail and number,
// once per product of that order. Uses the Payload Local API and lib/notify.server.
import type { Payload } from 'payload'

import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { rateAllowed, rateHit } from '@/lib/http.server'
import { notify } from '@/lib/notify.server'

import { siteUrl } from './checkout/drafts.server'
import { orderOfReviewRef } from './reviewAsk.server'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export type ReviewInput = {
  product?: unknown
  rating?: unknown
  name?: unknown
  email?: unknown
  text?: unknown
  company?: unknown
  order?: unknown
}
export type ReviewFile = { data: Buffer; mimetype: string; name: string; size: number }

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const PHOTO_MAX = 4 * 1024 * 1024

export async function submitReview(
  payload: Payload,
  b: ReviewInput,
  ip: string,
  files: ReviewFile[] = [],
  account = '',
) {
  if (b.company) return { ok: false, message: 'Перевірте форму' }
  // An order's page rates several products in a row: its own allowance
  const rateKey = b.order ? `review:${ip}:${String(b.order).slice(0, 40)}` : `review:${ip}`
  if (!rateAllowed(rateKey, b.order ? 20 : 5, 3600_000))
    return { ok: false, message: 'Забагато відгуків поспіль. Спробуйте пізніше.' }

  const productId = Number(b.product)
  const rating = Math.round(Number(b.rating))
  const name = String(b.name ?? '')
    .trim()
    .slice(0, 60)
  // A signed-in buyer writes as their account
  const email = (account || String(b.email ?? '')).trim().toLowerCase().slice(0, 160)
  const text = String(b.text ?? '')
    .trim()
    .slice(0, 2000)
  if (!Number.isInteger(productId)) return { ok: false, message: 'Товар не знайдено' }
  if (!(rating >= 1 && rating <= 5))
    return { ok: false, message: 'Поставте оцінку від 1 до 5 зірок' }
  if (name.length < 2) return { ok: false, message: 'Вкажіть ім’я' }
  if (email && !EMAIL.test(email)) return { ok: false, message: 'Перевірте email' }
  if (text.length < 10)
    return { ok: false, message: 'Напишіть хоча б кілька слів (від 10 символів)' }
  if (files.length > 3) return { ok: false, message: 'Можна додати до 3 фото' }
  if (files.some((f) => !PHOTO_TYPES.includes(f.mimetype) || f.size > PHOTO_MAX))
    return { ok: false, message: 'Фото має бути JPG, PNG або WebP до 4 МБ' }

  const product = await payload
    .findByID({ collection: 'products', id: productId, depth: 0, overrideAccess: true })
    .catch(() => null)
  if (!product) return { ok: false, message: 'Товар не знайдено' }

  // From the order's review link: verified by the order itself, once per product
  let orderNumber: number | null = null
  let orderEmail = ''
  if (b.order) {
    const order = await orderOfReviewRef(payload, String(b.order).slice(0, 40))
    if (!order) return { ok: false, message: 'Посилання недійсне' }
    if (!((order.lines ?? []) as OrderLine[]).some((l) => l.product === productId))
      return { ok: false, message: 'Цього товару немає в замовленні' }
    const { totalDocs } = await payload.count({
      collection: 'reviews',
      overrideAccess: true,
      where: {
        and: [{ orderNumber: { equals: order.orderNumber } }, { product: { equals: productId } }],
      },
    })
    if (totalDocs) return { ok: false, message: 'Ви вже оцінили цей товар — дякуємо!' }
    orderNumber = order.orderNumber ?? null
    orderEmail = (order.customerEmail ?? '').toLowerCase()
  }

  // Bought it? An order (not cancelled) with this email and this product — proof only for the signed-in account
  let verified = !!orderNumber
  let emailMatches = false
  if (email && !verified) {
    const { docs } = await payload.find({
      collection: 'orders',
      where: {
        and: [
          { customerEmail: { equals: email } },
          { status: { not_in: ['cancelled', 'refunded'] } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { lines: true },
    })
    emailMatches = docs.some((o) =>
      ((o.lines ?? []) as OrderLine[]).some((l) => l.product === productId),
    )
    verified = emailMatches && !!account
  }

  // Photos first (hidden until the review is published), then the review that lists them
  const photos: number[] = []
  for (const [i, f] of files.entries()) {
    const ext = f.mimetype === 'image/png' ? 'png' : f.mimetype === 'image/webp' ? 'webp' : 'jpg'
    const doc = await payload.create({
      collection: 'review-photos',
      overrideAccess: true,
      data: { alt: `Фото покупця: ${product.title}`, public: false },
      file: {
        data: f.data,
        mimetype: f.mimetype,
        name: `review-${productId}-${Date.now()}-${i + 1}.${ext}`,
        size: f.size,
      },
    })
    photos.push(doc.id)
  }

  const review = await payload.create({
    collection: 'reviews',
    overrideAccess: true,
    data: {
      product: productId,
      rating,
      name,
      email: email || orderEmail || undefined,
      text,
      verified,
      orderNumber,
      status: 'pending',
      photos: photos.map((photo) => ({ photo })),
    },
  })
  rateHit(rateKey, 3600_000)
  void notify(payload, null, {
    title: `⭐ Новий відгук: ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`,
    lines: [
      ['Товар', product.title],
      ['Ім’я', name],
      [
        'Покупка',
        orderNumber
          ? `замовлення №${orderNumber}`
          : verified
            ? 'підтверджена (кабінет)'
            : emailMatches
              ? 'пошта збігається із замовленням — не підтверджено'
              : '',
      ],
      ['Текст', text.slice(0, 300)],
      ['Фото', photos.length ? String(photos.length) : ''],
    ],
    buttons: [['Перевірити й опублікувати', `${siteUrl()}/admin/collections/reviews/${review.id}`]],
  })
  return { ok: true }
}
