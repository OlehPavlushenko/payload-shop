// The discounts engine's types (lib/discounts/engine): a discount as the engine sees it (scope, benefit, combines),
// a cart line, what each line got off, the applied summary, sets, goals, the engine's input and answer. Types only.
import type { BundleClaim } from '../bundles'

export type DClass = 'product' | 'order' | 'shipping'
export type Combines = { product: boolean; order: boolean; shipping: boolean }

export type Scope = {
  /** The whole cart (appliesTo «order» or «all products»). */
  all: boolean
  products: number[]
  /** Category ids (brands are categories too); a product in a sub-category counts (EngineLine.categories has its ancestors). */
  categories: number[]
  excludeProducts: number[]
  excludeCategories: number[]
  /** «Не застосовувати до товарів зі старою ціною». */
  skipSale: boolean
}

export type Tier = { quantity: number; percent: number }
export type BundleTier = { count: number; percent: number }

/** Units that count together and get one percent (./positions): a set's own and the loose ones that fill it. */
export type UnitGroup = {
  percent: number
  /** Things in it, a ready set as its contents. */
  count: number
  own: { index: number; quantity: number }[]
  extra: { index: number; quantity: number }[]
  /** What the cart says on the lines: the set's own and the ones that joined it. */
  ownTitle: string
  extraTitle: string
  /** A set from a builder: drawn as a card. */
  set?: { claim: number; slug: string; title: string }
}

export type Benefit =
  | { type: 'percent'; percent: number }
  | { type: 'fixedPerItem'; amount: number }
  | { type: 'fixedPerOrder'; amount: number }
  | { type: 'fixedPrice'; price: number }
  | { type: 'bxgy'; buyQty: number; getQty: number; getPercent: number; maxUses: number }
  | { type: 'nthItem'; nth: number; percent: number }
  | {
      type: 'gift'
      product: number
      variant: number | null
      price: number
      title: string
      options: string
      available: boolean
    }
  | { type: 'freeShipping' }
  /** «Рахувати весь кошик»: every set at its own percent (./positions). */
  | { type: 'groups'; groups: UnitGroup[] }
  | { type: 'volume'; tiers: Record<number, Tier[]> }
  /** «Підписка» (lib/subscriptions): the subscribed lines' percent by `product:variant`. */
  | { type: 'subscription'; percents: Record<string, number> }
  | {
      type: 'bundle'
      defs: {
        slug: string
        title: string
        tiers: BundleTier[]
        productIds: number[]
        max: number
        repeat?: number
        /** A gift line (1 ₴) for each set that reaches the last tier; `available` = in stock. */
        gift?: { product: number; price: number; title: string; available: boolean; left?: number }
      }[]
      claims: BundleClaim[]
    }

export type EngineDiscount = {
  id: string
  code?: string | null
  title: string
  automatic: boolean
  /** order class when the scope is the whole order and the benefit is percent / a fixed sum for the order */
  appliesToOrder: boolean
  scope: Scope
  benefit: Benefit
  minSubtotal: number
  minQuantity: number
  combines: Combines
  priority: number
  builtin?: Builtin
  /** For messages: «категорії «Краса»», «бренду Biox». */
  scopeLabel?: string
}

export type EngineLine = {
  product: number
  variant: number | null
  price: number
  quantity: number
  /** The product's categories with all their ancestors. */
  categories: number[]
  onSale: boolean
  /** Lowered already (an old price in a shop with a discount ceiling): counts in sets, gets nothing more. */
  locked?: boolean
}

export type LineDiscount = {
  id: string
  code?: string
  title: string
  class: DClass
  amount: number
}
export type ResultLine = {
  index: number
  product: number
  variant: number | null
  price: number
  quantity: number
  gift: boolean
  locked?: boolean
  title?: string
  options?: string
  discounts: LineDiscount[]
  total: number
}
/** A «Збери свій набір» set as the engine counted it: which cart lines gave it a unit and what each unit got off
 * (the cart draws the set as a card from this, so it always matches the prices). */
export type BundleSet = {
  claim: number
  slug: string
  title: string
  percent: number
  lines: { index: number; amount: number }[]
  /** Loose goods that fill it and how many things it is with them (./positions). */
  beside?: number
  count?: number
  /** Its percent comes from ./positions, not from the builder's own discount. */
  counted?: boolean
}
export type Builtin = 'volume' | 'bundle' | 'subscription'
export type Applied = {
  id: string
  code?: string
  title: string
  class: DClass
  amount: number
  builtin?: Builtin
  freeShipping?: boolean
}

export type EngineInput = {
  lines: EngineLine[]
  candidates: EngineDiscount[]
  /** The id of the entered code's discount, if any (for its status message). */
  codeId?: string | null
  /** The shop's free-delivery threshold in kopecks (0 = none). */
  shippingThreshold: number
  /** All discounts together take at most this percent off a line (0 / none: no ceiling). Gifts and delivery aside. */
  maxPercent?: number
}

export type EngineResult = {
  lines: ResultLine[]
  applied: Applied[]
  subtotal: number
  productDiscount: number
  orderDiscount: number
  discountTotal: number
  /** The goods after all discounts (gift lines included at their 1 ₴). */
  goods: number
  freeShipping: boolean
  /** The entered code: applied, or why not (exact text for the buyer). `info` = not an error (lost to a better one). */
  code?: { ok: boolean; info?: boolean; message?: string }
  notes: string[]
  hints: string[]
  /** Whole-cart goals for the cart's progress bar (./goals): automatic gifts and order discounts from a sum. */
  goals: CartGoal[]
  /** «Збери свій набір» sets: with their discount, then those of builders without one (percent 0). */
  sets: BundleSet[]
}

/** A whole-cart goal: «from 2 000 ₴ — a shaker as a gift» / «from 3 000 ₴ — −10%». `at` in kopecks. */
export type CartGoal = { at: number; kind: 'gift' | 'discount'; title: string; reached: boolean }
