// «Отримане» from Nova Poshta by itself: every hour the shipped orders with a ТТН are checked against NP tracking
// (lib/checkout/novaposhta.server trackParcels). Received (NP codes 9 / 10 / 11 / 106) → the order moves to «Отримане»
// through the same update a manager's click makes (stageRules checked; bonuses, the buyer's Telegram, the review ask
// follow from the orders hooks). Refused / returned (102 / 103 / 108 …) → one Telegram alert to the managers. A
// waybill NP still hasn't got the parcel for (code 1) a day after it was made → one alert «ще не передано». Each
// automatic step leaves a line in the order's «Нотатка менеджера» (also what keeps an alert from repeating).
// Server only: Payload Local API, NP API (NOVA_POSHTA_API_KEY), lib/notify.server. Job npTrackingHourly (payload.config).
import type { Payload } from 'payload'

import { KYIV_TZ } from '@/lib/dates'
import { notify } from '@/lib/notify.server'
import type { Order } from '@/payload-types'
import { SOURCES } from '@/lib/orders/orderHistory.server'

import { siteUrl } from './drafts.server'
import { trackParcels } from './novaposhta.server'
import { stageBlock } from './stageRules'

type Done = { checked: number; received: number; refused: number; waiting: number }

const DAY = 24 * 3600_000

const stamp = () => new Date().toLocaleString('uk-UA', { timeZone: KYIV_TZ })
const refusedMark = (ttn: string) => `Нова Пошта: відмова / повернення ${ttn}`
const waitingMark = (ttn: string) => `Нова Пошта ще не отримала посилку ${ttn}`

/** One pass over the shipped Nova Poshta orders; never throws (a failed NP call leaves the orders as they are). */
export async function npTrackingRun(payload: Payload): Promise<Done> {
  const done: Done = { checked: 0, received: 0, refused: 0, waiting: 0 }
  if (!process.env.NOVA_POSHTA_API_KEY) return done
  const { docs } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { status: { equals: 'shipped' } },
        { 'delivery.carrier': { equals: 'np' } },
        { 'delivery.waybill': { exists: true } },
      ],
    },
    limit: 500,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const orders = docs.filter((o) => o.delivery?.waybill)
  for (let i = 0; i < orders.length; i += 100) {
    const part = orders.slice(i, i + 100)
    const tracks = await trackParcels(
      part.map((o) => ({ ttn: String(o.delivery?.waybill), phone: o.contact?.phone })),
    ).catch(() => ({}) as Awaited<ReturnType<typeof trackParcels>>)
    for (const order of part) {
      const ttn = String(order.delivery?.waybill)
      const track = tracks[ttn]
      if (!track) continue
      done.checked++
      try {
        if (track.stage === 'good' && !stageBlock(order, 'completed')) {
          await save(payload, order, {
            status: 'completed',
            managerNote: note(
              order,
              `${stamp()} Нова Пошта: посилку отримано — «Отримане» автоматично`,
            ),
          })
          done.received++
        } else if (track.stage === 'bad' && !(order.managerNote ?? '').includes(refusedMark(ttn))) {
          await notify(payload, null, {
            title: `Нова Пошта: відмова або повернення — №${order.orderNumber}`,
            lines: [
              ['Покупець', order.contact?.fullName],
              ['ТТН', ttn],
              ['Статус НП', track.status],
            ],
            buttons: [['Відкрити замовлення', `${siteUrl()}/admin/collections/orders/${order.id}`]],
          })
          await save(payload, order, {
            managerNote: note(order, `${stamp()} ${refusedMark(ttn)}: ${track.status}`),
          })
          done.refused++
        } else if (
          track.stage === 'new' &&
          track.created &&
          Date.now() - track.created > DAY &&
          !(order.managerNote ?? '').includes(waitingMark(ttn))
        ) {
          // The waybill is made but the parcel never reached NP: forgotten on the shelf, or the courier didn't come
          await notify(payload, null, {
            title: `Посилку ще не передано Новій Пошті — №${order.orderNumber}`,
            lines: [
              ['Покупець', order.contact?.fullName],
              ['ТТН', ttn],
              [
                'Створено',
                new Date(track.created).toLocaleDateString('uk-UA', { timeZone: 'UTC' }),
              ],
            ],
            buttons: [['Відкрити замовлення', `${siteUrl()}/admin/collections/orders/${order.id}`]],
          })
          await save(payload, order, {
            managerNote: note(
              order,
              `${stamp()} ${waitingMark(ttn)}: ТТН створено понад добу тому`,
            ),
          })
          done.waiting++
        }
      } catch (e) {
        payload.logger.warn(`np tracking №${order.orderNumber}: ${(e as Error).message}`)
      }
    }
  }
  return done
}

const note = (order: Order, line: string) => [order.managerNote, line].filter(Boolean).join('\n')

const save = (payload: Payload, order: Order, data: Partial<Order>) =>
  payload.update({
    collection: 'orders',
    id: order.id,
    data,
    overrideAccess: true,
    depth: 0,
    context: { changeSource: SOURCES.np },
  })
