// What POST /next/cart/price answers (the discounts engine on the buyer's cart, lib/discounts/server), shared by
// the route and the storefront hook (components/Discount/useCartPricing). Amounts are kopecks. Plain TypeScript.

export type PricedDiscount = { id: string; title: string; amount: number }

export type CartPrice = {
  /** One per cart line, in the order sent: its product discounts and the line after them (order discounts and
   * free shipping are summary rows). */
  lines: { discounts: PricedDiscount[]; total: number }[]
  /** Gift lines the order will get (sold at 1 ₴). */
  gifts: {
    product: number
    variant: number | null
    title: string
    options: string
    price: number
    total: number
    image: string | null
    slug: string
  }[]
  /** The summary rows: every discount with a sum (product and order discounts). */
  rows: { id: string; label: string; amount: number; code?: string }[]
  /** Goods before discounts (gift lines at their price), the discounts, and what the goods cost after them. */
  subtotal: number
  discountTotal: number
  goods: number
  /** Delivery is free (a free-shipping discount or the threshold after discounts; a courier still pays). */
  freeShipping: boolean
  /** The lowest free-delivery threshold the buyer can reach (0 — none). */
  freeShippingFrom: number
  /** The most bonuses this order may take under the shop's discount ceiling (null / none: no ceiling). */
  bonusRoom?: number | null
  /** The entered code: applied, lost to a better discount (info), or why not; keep = the code exists and is on. */
  code: {
    code: string
    ok: boolean
    info?: boolean
    keep?: boolean
    message?: string
    amount?: number
  } | null
  /** «Застосовано вигіднішу знижку…», «… не діє разом із кодом …». */
  notes: string[]
  /** «Ще 120 ₴ — і шейкер у подарунок», «Додайте ще 1 товар — і найдешевший безкоштовно». */
  hints: string[]
  /** «Кухня: ще 2 товари — і знижка −11%», «Сортери: …»: one per kind of goods, all shown. */
  setHints?: string[]
  /** Whole-cart goals (a gift / a discount from a sum) for the progress bar beside free delivery (engine CartGoal). */
  goals?: { at: number; kind: 'gift' | 'discount'; title: string; reached: boolean }[]
  /** «Збери свій набір» sets with their discount: the cart lines (index in `lines`) and each unit's amount off. */
  sets?: {
    claim: number
    slug: string
    title: string
    percent: number
    lines: { index: number; amount: number }[]
    /** Loose goods that fill it and how many things it is with them. */
    beside?: number
    count?: number
  }[]
}
