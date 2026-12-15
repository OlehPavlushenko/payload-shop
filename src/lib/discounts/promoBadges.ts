// Promo badges on product cards and the product page from the automatic product discounts that are on now
// (lib/discounts/promoBadges.server builds the list; the root layout hands it to ShopSettings → usePromoBadge):
// a short chip for the card («−10%», «2+1», «2-й −50%») and a line for the product page («−10% на Biox до неділі»).
// badgeFor() matches a product by id and categories (descendants already expanded), honouring exclusions and
// «not on sale items». promoPrice() is a unit's price after a badge that lowers each unit (percent, a sum per item,
// a fixed price), so cards and the product page show the price the cart will count. Plain TypeScript.
import { KYIV_TZ } from '@/lib/dates'

export type PromoBadge = {
  id: number
  /** The card chip: «−10%», «2+1». */
  short: string
  /** The product page line: the discount's title and until when («−10% на Biox до неділі»). */
  text: string
  all: boolean
  products: number[]
  categories: number[]
  excludeProducts: number[]
  excludeCategories: number[]
  skipSale: boolean
  priority: number
  /** Lowers every unit: −percent, −amount (kopecks) or a fixed price; absent for 2+1 / «N-й товар». */
  unit?: { percent?: number; amount?: number; price?: number }
}

/** A unit's price after the badge (kopecks), or null when the badge doesn't lower every unit. */
export function promoPrice(
  badge: PromoBadge | null | undefined,
  price: number | null | undefined,
): number | null {
  const u = badge?.unit
  if (!u || !price) return null
  const after =
    u.percent != null
      ? Math.round((price * (100 - Math.min(100, u.percent))) / 100)
      : u.amount != null
        ? Math.max(0, price - u.amount)
        : u.price != null
          ? Math.min(price, u.price)
          : price
  return after < price ? after : null
}

type ProductRef = { id: number; categories?: unknown; onSale?: boolean }

const idOf = (v: unknown) =>
  typeof v === 'number' ? v : v && typeof v === 'object' ? (v as { id?: number }).id : undefined

/** The badge for a product (the highest priority that matches), or null. */
export function badgeFor(
  badges: PromoBadge[] | null | undefined,
  product: ProductRef,
): PromoBadge | null {
  if (!badges?.length) return null
  const cats = (Array.isArray(product.categories) ? product.categories : [])
    .map(idOf)
    .filter((x): x is number => typeof x === 'number')
  for (const b of badges) {
    if (b.skipSale && product.onSale) continue
    if (b.excludeProducts.includes(product.id) || cats.some((c) => b.excludeCategories.includes(c)))
      continue
    if (b.all || b.products.includes(product.id) || cats.some((c) => b.categories.includes(c)))
      return b
  }
  return null
}

const UNTIL_DAY = [
  'до неділі',
  'до понеділка',
  'до вівторка',
  'до середи',
  'до четверга',
  'до п’ятниці',
  'до суботи',
]

/** «до неділі» within a week, «лише сьогодні» on the last day, else «до 15 грудня» (Kyiv time). */
export function untilText(endsAt: string | null | undefined, now = new Date()): string {
  if (!endsAt) return ''
  const end = new Date(endsAt)
  const kyiv = (d: Date) => new Date(d.toLocaleString('en-US', { timeZone: KYIV_TZ }))
  const e = kyiv(end)
  const n = kyiv(now)
  const days = Math.round(
    (Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()) -
      Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) /
      86400000,
  )
  if (days <= 0) return 'лише сьогодні'
  if (days < 7) return UNTIL_DAY[e.getDay()]
  return `до ${end.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: KYIV_TZ })}`
}
