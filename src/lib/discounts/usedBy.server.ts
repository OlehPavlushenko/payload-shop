// Which shop features hand out a discount by its code (admin pass 2026-12-14: «PHOTO», «REPEAT», «SPIN10» sat in
// «Знижки» with no word on where they come from): the fortune wheel's sectors and the promo popup (global promo), the
// quiz (global quiz), «Курс закінчується» and the photo-review reward (checkout-settings). GET /api/discounts/used-by →
// { [CODE]: ['Колесо фортуни (зразок для персональних кодів)', …] }, staff with the «content» job only.
import type { Endpoint, Payload } from 'payload'

import { can } from '@/access/roles'

export async function discountUsers(payload: Payload): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {}
  const add = (code: unknown, who: string) => {
    if (typeof code !== 'string' || !code.trim() || code.trim() === '-') return
    const k = code.trim().toUpperCase()
    const list = (out[k] ??= [])
    if (!list.includes(who)) list.push(who)
  }
  const [promo, quiz, settings] = await Promise.all([
    payload.findGlobal({ slug: 'promo', depth: 0, overrideAccess: true }).catch(() => null),
    payload.findGlobal({ slug: 'quiz', depth: 0, overrideAccess: true }).catch(() => null),
    payload
      .findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
      .catch(() => null),
  ])
  const p = promo as {
    popup?: { discountCode?: string }
    wheel?: { segments?: { code?: string; empty?: boolean }[] }
  } | null
  for (const s of p?.wheel?.segments ?? [])
    if (!s.empty) add(s.code, 'Колесо фортуни — зразок для персональних кодів, тримайте вимкненою')
  add(p?.popup?.discountCode, 'Промо-попап')
  add((quiz as { promoCode?: string } | null)?.promoCode, 'Квіз «Підбір за 30 секунд»')
  const c = settings as {
    reorder?: { discountCode?: string }
    reviewAsk?: { photoDiscountCode?: string }
  } | null
  add(c?.reorder?.discountCode, '«Курс закінчується» — зразок для персональних кодів')
  add(c?.reviewAsk?.photoDiscountCode, 'Нагорода за відгук з фото — зразок для персональних кодів')
  return out
}

export const discountUsedBy: Endpoint = {
  path: '/used-by',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content'))
      return Response.json({ message: 'Немає доступу' }, { status: 403 })
    return Response.json(await discountUsers(req.payload))
  },
}
