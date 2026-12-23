// Subscriptions on the server (app «subscriptions», docs/subscriptions.md; v1 = the buyer confirms each delivery):
// - start and end with orders: ./subscriptionStart.server; the signed link and days: ./subscriptionKit.server;
// - act(): confirm (an ordinary order through lib/checkout/placeOrder with the subscription discount — cash on
//   delivery «Підтверджене», a card order waits for its payment), skip, move, interval, quantity, payment, pause,
//   resume, cancel (with its reason), and for managers «Дзвінок зроблено»; every step goes into the timeline;
// - reminders and the nightly job: ./subscriptionRemind.server; the box and page views: ./subscriptionView.server;
// - manageEndpoint: POST /api/subscriptions/:id/manage for the admin panel (job «orders»).
// Uses the Payload Local API, lib/subscriptions, lib/discounts/server, lib/checkout/placeOrder.server, lib/notify,
// lib/buyerTelegram.server, lib/emails.server, lib/sms.server.
import type { Payload, PayloadRequest } from 'payload'
import { can } from '@/access/roles'
import type { Order, Subscription } from '@/payload-types'
import { kyivDay } from '@/lib/dates'
import { fail, jsonBody, routeId } from './api.server'
import { formatUAH } from './currency'
import { GUEST_MESSAGE, guestMode } from './guest'
import { siteUrl } from './checkout/drafts.server'
import { cardPayment } from './checkout/orderPay.server'
import { placeOrder } from './checkout/placeOrder.server'
import type { CheckoutForm } from './checkout/options'
import { notify } from './notify.server'
import { CANCEL_REASONS, intervalLabel, type CancelReason } from './subscriptions'
import {
  idOf,
  DAY,
  addDays,
  dateOf,
  event,
  NO_CYCLE,
  daysUntil,
  dayUk,
  subRules,
} from './subscriptionKit.server'
import { intervalsOf, subView } from './subscriptionView.server'
import { remind } from './subscriptionRemind.server'

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────
export type ActResult =
  | {
      ok: true
      sub: Subscription
      message?: string
      order?: Order
      pay?: ReturnType<typeof cardPayment>
    }
  | { ok: false; message: string; status?: number }

export type Action =
  | { action: 'confirm' }
  | { action: 'skip' }
  | { action: 'move'; date: string }
  | { action: 'interval'; days: number }
  | { action: 'quantity'; line: number; quantity: number }
  | { action: 'payment'; payment: 'card' | 'cod' }
  | { action: 'pause'; months: number }
  | { action: 'resume' }
  | { action: 'cancel'; reason: string; note?: string; saved?: boolean }
  | { action: 'called'; note?: string }

/** One action on a subscription, by the buyer (by = «Покупець») or a manager (staff: their name). */
export async function act(
  payload: Payload,
  sub: Subscription,
  a: Action,
  opts: { by?: string; staff?: boolean; origin?: string } = {},
): Promise<ActResult> {
  const by = opts.by ?? 'Покупець'
  const rules = await subRules(payload)
  const save = async (data: Partial<Subscription>, message?: string): Promise<ActResult> => {
    const next = (await payload.update({
      collection: 'subscriptions',
      id: sub.id,
      overrideAccess: true,
      data,
    })) as Subscription
    return { ok: true, sub: next, message }
  }
  const status = sub.status ?? 'active'
  if (status === 'cancelled')
    return {
      ok: false,
      message: 'Підписку скасовано. Щоб відновити, оформіть товар підпискою ще раз.',
    }
  if (status === 'pending' && a.action !== 'cancel')
    return { ok: false, message: 'Підписка почнеться, щойно перше замовлення буде оплачене.' }
  const next = kyivDay(sub.nextDate ?? Date.now())

  switch (a.action) {
    case 'confirm':
      return renew(payload, sub, by, opts.origin)
    case 'skip': {
      if (status !== 'active') return { ok: false, message: 'Підписка на паузі.' }
      const day = addDays(next, sub.days ?? 30)
      return save(
        {
          nextDate: dateOf(day),
          cycle: NO_CYCLE,
          timeline: event(
            sub,
            'skip',
            `Пропущено доставку ${dayUk(sub.nextDate)} → наступна ${dayUk(dateOf(day))}`,
            by,
          ),
        },
        `Пропустили. Наступна доставка — ${dayUk(dateOf(day))}.`,
      )
    }
    case 'move': {
      const day = String(a.date ?? '').slice(0, 10)
      const d = daysUntil(dateOf(day))
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || d < 1 || d > 120)
        return { ok: false, message: 'Оберіть дату від завтра до 4 місяців наперед.' }
      return save(
        {
          nextDate: dateOf(day),
          status: 'active',
          pausedUntil: null,
          cycle: NO_CYCLE,
          timeline: event(sub, 'move', `Перенесено на ${dayUk(dateOf(day))}`, by),
        },
        `Перенесли на ${dayUk(dateOf(day))}.`,
      )
    }
    case 'interval': {
      const days = Math.round(Number(a.days))
      const allowed = opts.staff
        ? days >= 7 && days <= 180
        : (await intervalsOf(payload, sub, rules)).includes(days)
      if (!allowed) return { ok: false, message: 'Такого інтервалу немає.' }
      return save(
        { days, timeline: event(sub, 'interval', `Тепер ${intervalLabel(days)}`, by) },
        `Тепер ${intervalLabel(days)}.`,
      )
    }
    case 'quantity': {
      const lines = [...(sub.lines ?? [])]
      const i = Math.floor(Number(a.line))
      const q = Math.floor(Number(a.quantity))
      if (!lines[i] || !(q >= 1 && q <= 20))
        return { ok: false, message: 'Кількість — від 1 до 20.' }
      lines[i] = { ...lines[i], quantity: q }
      return save(
        { lines, timeline: event(sub, 'quantity', `${lines[i].title}: ${q} шт.`, by) },
        'Кількість змінено.',
      )
    }
    case 'payment': {
      const p = a.payment === 'cod' ? 'cod' : 'card'
      if (p === 'cod' && !rules.cod)
        return { ok: false, message: 'Підписку можна оплачувати лише карткою.' }
      const form = { ...((sub.form ?? {}) as CheckoutForm), payment: p }
      return save(
        {
          payment: p,
          form,
          timeline: event(
            sub,
            'payment',
            p === 'cod' ? 'Оплата при отриманні' : 'Оплата карткою',
            by,
          ),
        },
        'Спосіб оплати змінено.',
      )
    }
    case 'pause': {
      const months = [1, 2, 3].includes(Number(a.months)) ? Number(a.months) : 1
      const until = addDays(kyivDay(), months * 30)
      return save(
        {
          status: 'paused',
          pausedUntil: dateOf(until),
          nextDate: dateOf(until),
          cycle: NO_CYCLE,
          timeline: event(sub, 'pause', `Пауза до ${dayUk(dateOf(until))}`, by),
        },
        `Поставили на паузу до ${dayUk(dateOf(until))}. Перед відновленням нагадаємо.`,
      )
    }
    case 'resume': {
      const day = [next, addDays(kyivDay(), rules.remindDays)].sort().at(-1)!
      return save(
        {
          status: 'active',
          pausedUntil: null,
          nextDate: dateOf(day),
          cycle: NO_CYCLE,
          timeline: event(sub, 'resume', `Відновлено, доставка ${dayUk(dateOf(day))}`, by),
        },
        `Відновили. Наступна доставка — ${dayUk(dateOf(day))}.`,
      )
    }
    case 'cancel': {
      const reason = (a.reason in CANCEL_REASONS ? a.reason : 'other') as CancelReason
      const note = String(a.note ?? '')
        .trim()
        .slice(0, 300)
      const r = await save(
        {
          status: 'cancelled',
          cycle: NO_CYCLE,
          cancel: { reason, note, at: new Date().toISOString(), saved: !!a.saved },
          timeline: event(
            sub,
            'cancel',
            `Скасовано: ${CANCEL_REASONS[reason]}${note ? ` — ${note}` : ''}`,
            by,
          ),
        },
        'Підписку скасовано. Дякуємо, що були з нами!',
      )
      if (!opts.staff)
        void notify(payload, null, {
          title: '🔕 Покупець скасував підписку',
          lines: [
            ['Покупець', sub.contact?.fullName],
            ['Телефон', sub.contact?.phone],
            ['Причина', `${CANCEL_REASONS[reason]}${note ? ` — ${note}` : ''}`],
            ['Доставок', sub.count ?? 1],
          ],
          buttons: [
            ['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`],
          ],
        })
      return r
    }
    case 'called': {
      if (!opts.staff) return { ok: false, message: 'Недоступно.' }
      return save(
        {
          cycle: { ...sub.cycle, needsCall: false },
          timeline: event(
            sub,
            'call',
            `Дзвінок зроблено${a.note ? `: ${String(a.note).slice(0, 200)}` : ''}`,
            by,
          ),
        },
        'Позначено.',
      )
    }
  }
  return { ok: false, message: 'Невідома дія.' }
}

/** Subscriptions whose next order is being made: a second «Підтвердити» at the same moment is refused. */
const renewing = new Set<number>()
async function renew(
  payload: Payload,
  { id }: Subscription,
  by: string,
  origin = siteUrl(),
): Promise<ActResult> {
  if (renewing.has(id)) return { ok: false, message: 'Замовлення вже створюється.' }
  renewing.add(id)
  try {
    // Read again inside the lock: a request that came with it read before the first one saved its order
    const args = { collection: 'subscriptions', id, depth: 1, overrideAccess: true } as const
    return await renewOnce(payload, await payload.findByID(args), by, origin)
  } finally {
    renewing.delete(id)
  }
}

/** «Підтвердити»: the delivery as an ordinary order (placeOrder: prices, stock and the subscription discount now). */
async function renewOnce(
  payload: Payload,
  sub: Subscription,
  by: string,
  origin: string,
): Promise<ActResult> {
  if (sub.status !== 'active') return { ok: false, message: 'Спершу відновіть підписку.' }
  // One order per delivery: a second «Підтвердити» within two days shows the first one
  const last = [...(sub.timeline ?? [])].reverse().find((e) => e.kind === 'order')
  if (last?.at && Date.now() - Date.parse(last.at) < 2 * DAY)
    return { ok: false, message: `Цю доставку вже підтверджено: ${last.note}.` }
  const form = {
    ...((sub.form ?? {}) as CheckoutForm),
    payment: sub.payment === 'cod' ? 'cod' : 'card',
    comment: `Підписка №${sub.id}`,
  } as CheckoutForm
  const items = (sub.lines ?? []).map((l) => ({
    product: idOf(l.product)!,
    variant: idOf(l.variant),
    quantity: l.quantity ?? 1,
  }))
  const seq = (sub.count ?? 1) + 1
  const r = await placeOrder(
    payload,
    { form, items, subscribe: items.map((i) => ({ ...i, days: sub.days ?? 30 })) },
    idOf(sub.customer),
    undefined,
    { ref: sub.id, seq, confirmed: form.payment === 'cod' },
  )
  if (!r.ok) {
    void notify(payload, null, {
      title: '⚠️ Підписка: не вдалося створити замовлення',
      lines: [
        ['Покупець', sub.contact?.fullName],
        ['Телефон', sub.contact?.phone],
        ['Причина', r.message],
      ],
      buttons: [['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`]],
    })
    return { ok: false, status: r.status, message: r.message }
  }
  const order = r.order
  const day = addDays(
    [kyivDay(sub.nextDate ?? Date.now()), kyivDay()].sort().at(-1)!,
    sub.days ?? 30,
  )
  const saved = (await payload.update({
    collection: 'subscriptions',
    id: sub.id,
    overrideAccess: true,
    data: {
      count: seq,
      lastOrder: order.orderNumber,
      nextDate: dateOf(day),
      cycle: NO_CYCLE,
      timeline: event(sub, 'order', `Замовлення №${order.orderNumber}`, by),
    },
  })) as Subscription
  // As the checkout does: the buyer's letter / SMS for a cash order (a card one — once paid), the managers' alert
  if (form.payment !== 'card') {
    const [{ orderPlaced }, { smsOrderPlaced }] = await Promise.all([
      import('./emails.server'),
      import('./smsOrders.server'),
    ])
    void orderPlaced(payload, order)
    smsOrderPlaced(payload, order)
  }
  void notify(payload, 'newOrder', {
    title: `🔁 Підписка: замовлення №${order.orderNumber}`,
    lines: [
      ['Покупець', order.contact?.fullName],
      ['Телефон', order.contact?.phone],
      ['Доставка', order.delivery?.summary],
      ['Оплата', form.payment === 'card' ? 'картка (чекаємо оплату)' : 'при отриманні'],
      ['Сума', formatUAH(order.amount ?? 0)],
      ['Підтвердив', by],
    ],
    buttons: [['Відкрити замовлення', `${siteUrl()}/admin/collections/orders/${order.id}`]],
  })
  const pay =
    form.payment === 'card' && (order.amount ?? 0) > 0 ? cardPayment(order, origin) : undefined
  return { ok: true, sub: saved, order, pay, message: `Замовлення №${order.orderNumber} створено.` }
}

/** POST /api/subscriptions/:id/manage { action, … } — the admin panel (job «orders»). */
export async function manageEndpoint(req: PayloadRequest): Promise<Response> {
  if (!can(req.user, 'orders')) return fail('Доступ заборонено', 403)
  const id = routeId(req)
  if (!id) return fail('Не знайдено', 404)
  const sub = (await req.payload
    .findByID({ collection: 'subscriptions', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Subscription | null
  if (!sub) return fail('Не знайдено', 404)
  const body = (await jsonBody(req)) as Action | { action: 'view' | 'remind' }
  if (body.action === 'view')
    return Response.json({ ok: true, view: await subView(req.payload, sub) })
  if (guestMode()) return fail(GUEST_MESSAGE, 403)
  if (body.action === 'remind') {
    const used = await remind(req.payload, sub, 'before')
    await req.payload.update({
      collection: 'subscriptions',
      id,
      overrideAccess: true,
      data: {
        timeline: event(
          sub,
          'remind',
          `Нагадування надіслано вручну (${used.join(', ') || 'немає каналу'})`,
          nameOf(req.user),
        ),
      },
    })
    return Response.json({
      ok: true,
      message: used.length
        ? `Надіслано: ${used.join(', ')}.`
        : 'Немає куди надіслати: ні Telegram, ні e-mail, ні SMS.',
      view: await subView(
        req.payload,
        (await req.payload.findByID({
          collection: 'subscriptions',
          id,
          depth: 0,
          overrideAccess: true,
        })) as Subscription,
      ),
    })
  }
  const r = await act(req.payload, sub, body as Action, { by: nameOf(req.user), staff: true })
  if (!r.ok) return fail(r.message, r.status ?? 400)
  return Response.json({
    ok: true,
    message: r.message,
    order: r.order ? { id: r.order.id, number: r.order.orderNumber } : null,
    view: await subView(req.payload, r.sub),
  })
}

const nameOf = (user: unknown) => {
  const u = user as { name?: string | null; email?: string | null } | null
  return u?.name || u?.email || 'Менеджер'
}
