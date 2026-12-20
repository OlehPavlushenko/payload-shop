// Subscription reminders and the nightly job: remind (Telegram of the first order's chat, e-mail, SMS when the
// shop's SMS are on and there is no Telegram) and subscriptionsDaily (payload.config jobs: ends pauses, reminds N
// days before and on the day, two days after the date skips the delivery or asks a manager to call).
// Uses the Payload Local API, lib/buyerTelegram.server, lib/emails.server, lib/sms.server, lib/notify.server.
import type { Payload } from 'payload'
import type { Subscription } from '@/payload-types'
import { kyivDay } from '@/lib/dates'
import { formatUAH } from './currency'
import { featureOn } from './features'
import { esc } from './html'
import { siteUrl } from './checkout/drafts.server'
import { notify } from './notify.server'
import {
  addDays,
  dateOf,
  inDays,
  event,
  NO_CYCLE,
  daysUntil,
  dayUk,
  subRules,
  subLink,
} from './subscriptionKit.server'
import { boxOf } from './subscriptionView.server'

// ── Reminders ────────────────────────────────────────────────────────────────────────────────────────
/** The first order's Telegram chat (the buyer pressed «Статус у Telegram» there). */
async function chatOf(payload: Payload, sub: Subscription) {
  if (!sub.originOrder) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { orderNumber: { equals: sub.originOrder } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { contact: true },
  })
  return docs[0]?.contact?.telegramChat ?? null
}

/** The reminder over every channel the buyer has; returns the channels used. */
export async function remind(
  payload: Payload,
  sub: Subscription,
  kind: 'before' | 'today' | 'resume',
): Promise<string[]> {
  const used: string[] = []
  const box = await boxOf(payload, sub)
  const link = subLink(sub.id)
  const when = inDays(daysUntil(sub.nextDate))
  const what = box.lines
    .map((l) => `${l.title}${l.quantity > 1 ? ` × ${l.quantity}` : ''}`)
    .join(', ')
  const sum = `${formatUAH(box.goods)}${box.percent ? ` (−${box.percent}%)` : ''}`
  const pay = sub.payment === 'cod' ? 'оплата при отриманні' : 'оплата карткою після підтвердження'
  const head =
    kind === 'today'
      ? 'Сьогодні — доставка за підпискою'
      : `Доставка за підпискою ${when}, ${dayUk(sub.nextDate)}`
  const missing = box.lines.filter((l) => !l.available).map((l) => l.title)

  const chat = await chatOf(payload, sub)
  if (chat) {
    const { tellBuyer } = await import('./buyerTelegram.server')
    const ok = await tellBuyer(
      chat,
      [
        `<b>${esc(head)}</b>`,
        esc(what),
        `До сплати: <b>${esc(sum)}</b> · ${esc(pay)}`,
        ...(missing.length
          ? [`⚠️ Зараз немає: ${esc(missing.join(', '))} — підтвердіть без нього або перенесіть.`]
          : []),
        '',
        'Підтвердіть доставку — і ми відправимо замовлення. Або перенесіть чи пропустіть її.',
      ],
      [['Підтвердити · перенести · пропустити', link]],
    )
    if (ok) used.push('telegram')
  }
  if (sub.contact?.email) {
    const { buyerLetter } = await import('./emails.server')
    const ok = await buyerLetter(
      payload,
      sub.contact.email,
      head,
      head,
      [
        `${esc(what)}.`,
        `До сплати: <b>${esc(sum)}</b> — ${esc(pay)}.`,
        ...(missing.length
          ? [`Зараз немає: ${esc(missing.join(', '))}. Можна перенести доставку.`]
          : []),
        'Підтвердіть доставку — і ми відправимо замовлення. Не підходить дата? Перенесіть або пропустіть її за тим самим посиланням.',
      ],
      { href: link, label: 'Підтвердити доставку' },
    )
    if (ok) used.push('email')
  }
  if (!used.includes('telegram')) {
    const settings = await payload.findGlobal({
      slug: 'checkout-settings',
      depth: 0,
      overrideAccess: true,
    })
    if (settings.sms?.enabled && sub.contact?.phone) {
      const { sendSms } = await import('./sms.server')
      const r = await sendSms(payload, {
        phone: sub.contact.phone,
        text: `Підписка: доставка ${kind === 'today' ? 'сьогодні' : dayUk(sub.nextDate)}, ${formatUAH(box.goods)}. Підтвердіть: ${link}`,
        event: 'subscription',
        orderNumber: sub.originOrder,
      })
      if (r.ok) used.push('sms')
    }
  }
  return used
}

/** The nightly run: pauses that end, reminders, no answer after the date. */
export async function subscriptionsDaily(payload: Payload) {
  const done = { reminded: 0, today: 0, resumed: 0, skipped: 0, calls: 0 }
  if (!featureOn('subscriptions')) return done
  const rules = await subRules(payload)
  for (let page = 1; page < 100; page++) {
    const { docs, hasNextPage } = await payload.find({
      collection: 'subscriptions',
      where: { status: { in: ['active', 'paused'] } },
      sort: 'id',
      limit: 100,
      page,
      depth: 0,
      overrideAccess: true,
    })
    for (const sub of docs as Subscription[]) {
      try {
        const save = (data: Partial<Subscription>) =>
          payload.update({ collection: 'subscriptions', id: sub.id, overrideAccess: true, data })
        const left = daysUntil(sub.nextDate)
        if (sub.status === 'paused') {
          // The pause ends: the delivery date was set to its end; the reminder goes out as usual
          if (sub.pausedUntil && daysUntil(sub.pausedUntil) <= rules.remindDays) {
            await save({
              status: 'active',
              pausedUntil: null,
              cycle: NO_CYCLE,
              timeline: event(sub, 'resume', 'Пауза закінчилась', 'Магазин'),
            })
            done.resumed++
          }
          continue
        }
        if (left <= -2 && !sub.cycle?.needsCall) {
          if (rules.noAnswer === 'skip') {
            let day = kyivDay(sub.nextDate ?? Date.now())
            while (daysUntil(dateOf(day)) < 1) day = addDays(day, sub.days ?? 30)
            await save({
              nextDate: dateOf(day),
              cycle: NO_CYCLE,
              timeline: event(
                sub,
                'skip',
                `Немає відповіді — доставку пропущено, наступна ${dayUk(dateOf(day))}`,
                'Магазин',
              ),
            })
            done.skipped++
          } else {
            await save({
              cycle: { ...sub.cycle, needsCall: true },
              timeline: event(sub, 'call', 'Покупець не підтвердив — потрібен дзвінок', 'Магазин'),
            })
            void notify(payload, null, {
              title: '📞 Підписка: потрібен дзвінок',
              lines: [
                ['Покупець', sub.contact?.fullName],
                ['Телефон', sub.contact?.phone],
                ['Доставка була', dayUk(sub.nextDate)],
              ],
              buttons: [
                ['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`],
              ],
            })
            done.calls++
          }
          continue
        }
        if (left <= rules.remindDays && !sub.cycle?.remindedAt) {
          await remind(payload, sub, 'before')
          await save({
            cycle: { ...sub.cycle, remindedAt: new Date().toISOString() },
            timeline: event(
              sub,
              'remind',
              `Нагадування: доставка ${dayUk(sub.nextDate)}`,
              'Магазин',
            ),
          })
          done.reminded++
        } else if (
          left <= 0 &&
          !sub.cycle?.dayRemindedAt &&
          sub.cycle?.remindedAt &&
          kyivDay(sub.cycle.remindedAt) !== kyivDay()
        ) {
          await remind(payload, sub, 'today')
          await save({
            cycle: { ...sub.cycle, dayRemindedAt: new Date().toISOString() },
            timeline: event(sub, 'remind', 'Нагадування в день доставки', 'Магазин'),
          })
          done.today++
        }
      } catch (e) {
        payload.logger.error(`subscription ${sub.id}: ${(e as Error).message}`)
      }
    }
    if (!hasNextPage) break
  }
  return done
}
