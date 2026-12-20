// A subscription's start and end with its orders: startSubscriptions (after a checkout order with subscribed lines:
// one subscription per interval, «Очікує оплати» for an unpaid card order, else «Активна», the consent kept, the
// order marked «Підписка · 1», a letter with the link) and subscriptionOrderHook (orders afterChange: the first order
// paid → it starts; cancelled / refunded → it ends; a later delivery's cancellation is noted).
// Uses the Payload Local API, lib/subscriptions, lib/emails.server.
import type { CollectionAfterChangeHook, Payload } from 'payload'
import type { Order, Subscription } from '@/payload-types'
import { kyivDay } from '@/lib/dates'
import { esc } from './html'
import type { OrderLine } from './checkout/orderLines'
import type { CheckoutForm } from './checkout/options'
import { CONSENT_VERSION, consentText, intervalLabel, type SubPick } from './subscriptions'
import {
  idOf,
  addDays,
  dateOf,
  event,
  NO_CYCLE,
  dayUk,
  subRules,
  subLink,
} from './subscriptionKit.server'

// ── Start ────────────────────────────────────────────────────────────────────────────────────────────
/** After a checkout order: its subscribed lines become subscriptions (one per interval). Never throws. */
export async function startSubscriptions(
  payload: Payload,
  order: Order,
  picks: SubPick[],
  form: CheckoutForm,
  ip: string,
): Promise<Subscription[]> {
  const out: Subscription[] = []
  try {
    const lines = ((order.lines ?? []) as OrderLine[]).filter((l) => !l.gift)
    const byDays = new Map<number, SubPick[]>()
    for (const p of picks) byDays.set(p.days, [...(byDays.get(p.days) ?? []), p])
    const today = kyivDay()
    for (const [days, group] of byDays) {
      const mine = lines.filter((l) =>
        group.some((p) => p.product === l.product && p.variant === (l.variant ?? null)),
      )
      if (!mine.length) continue
      const text = consentText(`${mine.map((l) => l.title).join(', ')}, ${intervalLabel(days)}`)
      const sub = await payload.create({
        collection: 'subscriptions',
        overrideAccess: true,
        data: {
          status: form.payment === 'card' && order.paymentStatus !== 'paid' ? 'pending' : 'active',
          days,
          nextDate: dateOf(addDays(today, days)),
          lines: mine.map((l) => ({
            product: l.product,
            variant: l.variant ?? undefined,
            quantity: l.quantity,
            title: l.options ? `${l.title} (${l.options})` : l.title,
          })),
          payment: form.payment === 'cod' ? 'cod' : 'card',
          count: 1,
          originOrder: order.orderNumber,
          lastOrder: order.orderNumber,
          contact: { fullName: form.fullName, phone: form.phone, email: form.email || undefined },
          customer: idOf(order.customer) ?? undefined,
          form: { ...form, comment: '', subscribe: false },
          cycle: NO_CYCLE,
          consent: {
            version: CONSENT_VERSION,
            at: new Date().toISOString(),
            ip: ip.slice(0, 64),
            text,
          },
          timeline: [
            {
              at: new Date().toISOString(),
              kind: 'start',
              note: `Оформлено із замовленням №${order.orderNumber}`,
              by: 'Покупець',
            },
          ],
        },
      })
      out.push(sub)
    }
    if (out[0])
      await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        data: { subscription: { ref: out[0].id, seq: 1 } },
        context: { disableRevalidate: true },
      })
    // A letter with the link to manage it (the reminders carry it too)
    if (order.customerEmail && out.length) {
      const { buyerLetter } = await import('./emails.server')
      const s = out[0]
      void buyerLetter(
        payload,
        order.customerEmail,
        'Підписку оформлено',
        'Підписку оформлено',
        [
          `${esc(s.lines?.map((l) => l.title).join(', '))} — ${esc(intervalLabel(s.days ?? 30))}.`,
          `Наступна доставка — ${esc(dayUk(s.nextDate))}. За ${(await subRules(payload)).remindDays} дні до неї надішлемо нагадування, і замовлення створимо лише після вашого підтвердження.`,
          'Пропустити, перенести чи скасувати підписку можна будь-коли за кнопкою нижче.',
        ],
        { href: subLink(s.id), label: 'Керувати підпискою' },
      )
    }
  } catch (e) {
    payload.logger.error(`subscriptions for №${order.orderNumber}: ${(e as Error).message}`)
  }
  return out
}

// ── Orders hook ──────────────────────────────────────────────────────────────────────────────────────
/** Orders afterChange: the first order paid → its subscriptions start; cancelled or fully refunded → they end (a delivery: noted). */
export const subscriptionOrderHook: CollectionAfterChangeHook<Order> = ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  const ref = doc.subscription?.ref
  if (operation !== 'update' || !ref || !previousDoc) return doc
  const paid = doc.paymentStatus === 'paid' && previousDoc.paymentStatus !== 'paid'
  // A cancelled order and a fully refunded one end the same way: the buyer kept nothing from it
  const closed = (s?: string | null) => s === 'cancelled' || s === 'refunded'
  const cancelled = closed(doc.status) && !closed(previousDoc.status)
  const how = doc.status === 'refunded' ? 'повернене' : 'скасоване'
  if (!paid && !cancelled) return doc
  void (async () => {
    const payload = req.payload
    const first = (doc.subscription?.seq ?? 1) === 1
    const subs = first
      ? ((
          await payload.find({
            collection: 'subscriptions',
            where: { originOrder: { equals: doc.orderNumber } },
            limit: 10,
            depth: 0,
            overrideAccess: true,
          })
        ).docs as Subscription[])
      : [
          (await payload
            .findByID({ collection: 'subscriptions', id: ref, depth: 0, overrideAccess: true })
            .catch(() => null)) as Subscription | null,
        ].filter((s): s is Subscription => !!s)
    for (const sub of subs) {
      if (paid && first && sub.status === 'pending') {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            status: 'active',
            timeline: event(
              sub,
              'paid',
              `Замовлення №${doc.orderNumber} оплачено — підписка діє`,
              'Магазин',
            ),
          },
        })
      } else if (cancelled && first && (sub.count ?? 1) <= 1 && sub.status !== 'cancelled') {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            status: 'cancelled',
            cancel: {
              reason: 'other',
              note: `Замовлення №${doc.orderNumber} ${how}`,
              at: new Date().toISOString(),
            },
            timeline: event(
              sub,
              'cancel',
              `Замовлення №${doc.orderNumber} ${how} — підписку закрито`,
              'Магазин',
            ),
          },
        })
      } else if (cancelled) {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            timeline: event(
              sub,
              'order-cancel',
              `Замовлення №${doc.orderNumber} ${how}`,
              'Магазин',
            ),
          },
        })
      }
    }
  })().catch((e) =>
    req.payload.logger.error(`subscription hook №${doc.orderNumber}: ${(e as Error).message}`),
  )
  return doc
}
