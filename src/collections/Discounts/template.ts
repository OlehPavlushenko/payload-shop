// Discount templates (Знижка на товари / на замовлення / Купи X / Другий товар / Подарунок / Доставка): which template
// a discount belongs to, which fields it shows (`is`), and the save hooks that check a discount is filled and make
// «Що дає» / «На що діє» follow the template. Uses payload ValidationError; used by ./index and ./fields.
import { ValidationError, type PayloadRequest } from 'payload'

export type Template = 'products' | 'order' | 'bxgy' | 'nth' | 'gift' | 'shipping'
export type Data = Record<string, unknown> | undefined

/** The template a discount belongs to: chosen in the form, else read from what it gives and applies to. */
export function templateOf(data: Data): Template {
  const t = data?.template as Template | undefined
  if (t) return t
  switch (data?.type) {
    case 'bxgy':
      return 'bxgy'
    case 'nthItem':
      return 'nth'
    case 'gift':
      return 'gift'
    case 'freeShipping':
      return 'shipping'
    case 'fixedPerItem':
    case 'fixedPrice':
      return 'products'
    default:
      return (data?.appliesTo ?? 'order') === 'order' ? 'order' : 'products'
  }
}
export const is =
  (...ts: Template[]) =>
  (data: Data) =>
    ts.includes(templateOf(data))
export const BENEFITS: Record<Template, string[]> = {
  products: ['percentage', 'fixedPerItem', 'fixedPrice'],
  order: ['percentage', 'fixed'],
  bxgy: ['bxgy'],
  nth: ['nthItem'],
  gift: ['gift'],
  shipping: ['freeShipping'],
}
export const SCOPED: Template[] = ['products', 'bxgy', 'nth']

/** On save: a discount must say how much it gives and what it applies to (an empty one saved as «Активна» before). */
export function checkFilled({ data, req }: { data?: Data; req: PayloadRequest }) {
  if (!data) return data
  const t = templateOf(data)
  const errors: { path: string; message: string; label: string }[] = []
  const empty = (v: unknown) =>
    Array.isArray(v) ? v.length === 0 : v === null || v === undefined || v === '' || v === 0
  const type = data.type
  if ((t === 'products' || t === 'order') && type === 'percentage' && empty(data.percent))
    errors.push({ path: 'percent', label: 'Відсоток', message: 'Вкажіть відсоток знижки' })
  if (t === 'nth' && empty(data.percent))
    errors.push({ path: 'percent', label: 'Відсоток', message: 'Вкажіть відсоток знижки' })
  if (
    (t === 'products' || t === 'order') &&
    (type === 'fixed' || type === 'fixedPerItem') &&
    empty(data.amount)
  )
    errors.push({ path: 'amount', label: 'Сума', message: 'Вкажіть суму знижки' })
  if (t === 'products' && type === 'fixedPrice' && empty(data.fixedPrice))
    errors.push({
      path: 'fixedPrice',
      label: 'Ціна за одиницю',
      message: 'Вкажіть ціну за одиницю',
    })
  if (SCOPED.includes(t) && data.appliesTo === 'products' && empty(data.products))
    errors.push({ path: 'products', label: 'Товари', message: 'Оберіть товари, на які діє знижка' })
  if (SCOPED.includes(t) && data.appliesTo === 'categories' && empty(data.categories))
    errors.push({ path: 'categories', label: 'Категорії', message: 'Оберіть категорії або бренди' })
  if (t === 'gift' && empty(data.giftProduct))
    errors.push({ path: 'giftProduct', label: 'Подарунок', message: 'Оберіть товар-подарунок' })
  if (errors.length) throw new ValidationError({ collection: 'discounts', errors }, req.t)
  return data
}

/** On save: what it gives and applies to follow the template (a product template never applies to «the order»). */
export function followTemplate({ data }: { data?: Data }) {
  if (!data) return data
  const t = templateOf(data)
  const allowed = BENEFITS[t]
  if (!allowed.includes(String(data.type))) data.type = allowed[0]
  if (SCOPED.includes(t)) {
    if (!data.appliesTo || data.appliesTo === 'order') data.appliesTo = 'all'
  } else data.appliesTo = 'order'
  delete data.template
  return data
}
