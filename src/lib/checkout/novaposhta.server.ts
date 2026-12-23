// Nova Poshta for the admin (server only; ported from bioharmony/api/services/novaposhta.js): the waybill (ТТН)
// made from an order — the shop's sender (the API key's account: counterparty, contact, phone) and the branch it
// sends from (CheckoutSettings global → novaPoshta), the recipient's city and branch straight from the order (the
// checkout stored the directory refs), cash on delivery as a money return, who pays the delivery (the shop for a
// free-delivery order); its price beforehand (quote), the label as a PDF, deleting a waybill not yet handed in,
// and where parcels are (tracking, kept 10 minutes); estimate = the buyer's price at the checkout before the order
// exists (the shop's usual parcel weight, the cart sum rounded up to 100 ₴, kept 6 hours). Uses carriers.server np() and NOVA_POSHTA_API_KEY.
import { npName } from './npName'
import { KYIV_TZ } from '@/lib/dates'
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'

import { guestMode } from '@/lib/guest'

import { np } from './carriers.server'
import { demoEstimate } from './demoDirectory'
import { digits } from '@/lib/phone'
import type { OrderLine as Line } from './orderLines'

const kept = new Map<string, { at: number; value: Promise<unknown> }>()
function keep<T>(key: string, ms: number, load: () => Promise<T>): Promise<T> {
  const hit = kept.get(key)
  if (hit && Date.now() - hit.at < ms) return hit.value as Promise<T>
  const value = load().catch((e) => {
    kept.delete(key)
    throw e
  })
  kept.set(key, { at: Date.now(), value })
  return value
}

export type Sender = {
  cityRef?: string | null
  city?: string | null
  pointRef?: string | null
  point?: string | null
  weight?: number | null
}

export async function readSender(payload: Payload): Promise<Sender> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', overrideAccess: true, depth: 0 })
  return s.novaPoshta ?? {}
}

/** The API key's own sender: counterparty, contact person, phone (kept an hour). */
export function account() {
  return keep('account', 3600_000, async () => {
    const [c] = await np<{ Ref: string; Description?: string }>(
      'Counterparty',
      'getCounterparties',
      { CounterpartyProperty: 'Sender', Page: '1' },
    )
    if (!c) throw new Error('У кабінеті Нової Пошти немає відправника')
    const [p] = await np<{ Ref: string; Phones?: string; Description?: string }>(
      'Counterparty',
      'getCounterpartyContactPersons',
      { Ref: c.Ref, Page: '1' },
    )
    return {
      ref: c.Ref as string,
      contact: p?.Ref as string,
      phone: p?.Phones as string,
      name: (p?.Description || c.Description) as string,
    }
  })
}

const today = () =>
  new Date().toLocaleDateString('uk-UA', {
    timeZone: KYIV_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

export type Parcel = { weight: number; seats: number; cod: boolean }

/** What the order needs from Nova Poshta, or why a waybill can't be made here. */
function check(order: Order, sender: Sender) {
  const d = order.delivery
  if (d?.carrier !== 'np') return 'ТТН тут — лише для Нової Пошти'
  if (d.method === 'courier')
    return 'Кур’єрську доставку оформіть у кабінеті Нової Пошти й впишіть номер ТТН'
  if (!d.cityRef || !d.pointRef)
    return 'У замовленні немає відділення з довідника — оберіть його в картці «Доставка» замовлення'
  if (!sender.cityRef || !sender.pointRef)
    return 'Оберіть відділення відправлення: Магазин → Оформлення замовлення → Нова Пошта'
  return null
}

const amountUAH = (order: Order) => Math.max(1, Math.round((order.amount ?? 0) / 100))
/** What the buyer pays at the post office: the sum less a prepayment by card (lib/checkout/codGuard), hryvnias. */
export const codUAH = (order: Pick<Order, 'amount' | 'payment'>) =>
  Math.max(1, Math.round(((order.amount ?? 0) - (order.payment?.prepaid ?? 0)) / 100))

/** Nova Poshta's price for this parcel: { cost, codFee } in hryvnias. */
export async function quote(payload: Payload, order: Order, parcel: Parcel) {
  const sender = await readSender(payload)
  const problem = check(order, sender)
  if (problem) throw new Error(problem)
  const sum = amountUAH(order)
  const [p] = await np<{ Cost?: number | string; CostRedelivery?: number | string }>(
    'InternetDocument',
    'getDocumentPrice',
    {
      CitySender: sender.cityRef,
      CityRecipient: order.delivery!.cityRef,
      Weight: String(Math.max(0.1, parcel.weight)),
      SeatsAmount: String(Math.max(1, Math.round(parcel.seats))),
      ServiceType:
        order.delivery?.method === 'postomat' ? 'WarehousePostomat' : 'WarehouseWarehouse',
      CargoType: 'Parcel',
      Cost: String(sum),
      ...(parcel.cod
        ? { RedeliveryCalculate: { CargoType: 'Money', Amount: String(codUAH(order)) } }
        : {}),
    },
  )
  return { cost: Number(p?.Cost) || 0, codFee: Number(p?.CostRedelivery) || 0 }
}

/** What the buyer will pay Nova Poshta, at the checkout: { cost, codFee } in whole hryvnias, or null (no sender city). */
export async function estimate(
  payload: Payload,
  q: { cityRef: string; method: string; amountUAH: number; cod: boolean },
): Promise<{ cost: number; codFee: number } | null> {
  if (guestMode()) return demoEstimate(q)
  const sender = await readSender(payload)
  if (!sender.cityRef || !/^[0-9a-f-]{36}$/.test(q.cityRef)) return null
  const sum = Math.max(100, Math.ceil(q.amountUAH / 100) * 100)
  const service =
    q.method === 'courier'
      ? 'WarehouseDoors'
      : q.method === 'postomat'
        ? 'WarehousePostomat'
        : 'WarehouseWarehouse'
  return keep(`est:${q.cityRef}|${service}|${sum}|${q.cod ? 1 : 0}`, 6 * 3600_000, async () => {
    const [p] = await np<{ Cost?: number | string; CostRedelivery?: number | string }>(
      'InternetDocument',
      'getDocumentPrice',
      {
        CitySender: sender.cityRef,
        CityRecipient: q.cityRef,
        Weight: String(Math.max(0.1, Number(sender.weight) || 0.5)),
        SeatsAmount: '1',
        ServiceType: service,
        CargoType: 'Parcel',
        Cost: String(sum),
        ...(q.cod ? { RedeliveryCalculate: { CargoType: 'Money', Amount: String(sum) } } : {}),
      },
    )
    return {
      cost: Math.round(Number(p?.Cost) || 0),
      codFee: Math.round(Number(p?.CostRedelivery) || 0),
    }
  })
}

/** The waybill: { number, ref, cost, date }. The delivery is the recipient's unless the order ships free. */
export async function createWaybill(payload: Payload, order: Order, parcel: Parcel) {
  const sender = await readSender(payload)
  const problem = check(order, sender)
  if (problem) throw new Error(problem)
  const acc = await account()
  // NP takes Cyrillic names only: a Latin «Oleg Pavlushenko» goes as «Олег Павлушенко» (lib/checkout/npName)
  const [first, ...rest] = npName(String(order.contact?.fullName ?? '')).split(' ')
  const tel = digits(order.contact?.phone ?? '')
  if (!first || !rest.length)
    throw new Error(
      'Потрібні ім’я та прізвище отримувача українськими літерами — виправте їх у «Покупець і доставка» й натисніть «Зберегти»',
    )
  if (tel.length !== 12) throw new Error('Потрібен телефон отримувача')
  const [person] = await np<{ Ref: string; ContactPerson?: { data?: { Ref: string }[] } }>(
    'Counterparty',
    'save',
    {
      CounterpartyType: 'PrivatePerson',
      CounterpartyProperty: 'Recipient',
      // The form asks «Ім’я та прізвище» (Олена Коваленко)
      FirstName: first,
      LastName: rest.join(' '),
      MiddleName: '',
      Phone: tel,
      Email: '',
    },
  )
  // «success» with an empty list happens: a readable line for the manager instead of «reading 'Ref'»
  if (!person) throw new Error('Нова Пошта не зберегла отримувача. Спробуйте ще раз за хвилину.')
  const contact = person.ContactPerson?.data?.[0]?.Ref
  const sum = amountUAH(order)
  const lines = (order.lines ?? []) as Line[]
  const description =
    lines
      .map((l) => l.title)
      .join(', ')
      .slice(0, 100) || 'Товари'
  const [doc] = await np<{
    IntDocNumber: string | number
    Ref: string
    CostOnSite?: number | string
    EstimatedDeliveryDate?: string
  }>('InternetDocument', 'save', {
    PayerType: order.delivery?.free ? 'Sender' : 'Recipient',
    PaymentMethod: order.delivery?.free ? 'NonCash' : 'Cash',
    DateTime: today(),
    CargoType: 'Parcel',
    Weight: String(Math.max(0.1, parcel.weight)),
    SeatsAmount: String(Math.max(1, Math.round(parcel.seats))),
    ServiceType: order.delivery?.method === 'postomat' ? 'WarehousePostomat' : 'WarehouseWarehouse',
    Description: description,
    Cost: String(sum),
    CitySender: sender.cityRef,
    Sender: acc.ref,
    SenderAddress: sender.pointRef,
    ContactSender: acc.contact,
    SendersPhone: acc.phone,
    CityRecipient: order.delivery!.cityRef,
    Recipient: person.Ref,
    RecipientAddress: order.delivery!.pointRef,
    ContactRecipient: contact,
    RecipientsPhone: tel,
    ...(parcel.cod
      ? {
          BackwardDeliveryData: [
            { PayerType: 'Recipient', CargoType: 'Money', RedeliveryString: String(codUAH(order)) },
          ],
        }
      : {}),
  })
  if (!doc?.IntDocNumber)
    throw new Error(
      'Нова Пошта не повернула номер ТТН. Перевірте кабінет Нової Пошти й спробуйте ще раз.',
    )
  return {
    number: String(doc.IntDocNumber),
    ref: String(doc.Ref),
    cost: Number(doc.CostOnSite) || 0,
    date: String(doc.EstimatedDeliveryDate ?? ''),
  }
}

export async function deleteWaybill(ref: string) {
  await np('InternetDocument', 'delete', { DocumentRefs: ref })
}

/** The 100×100 mm label(s) as one PDF (the link holds the key, so the server fetches it). */
export async function labelPdf(number: string | string[]) {
  const list = (Array.isArray(number) ? number : [number])
    .map((n) => `orders[]/${encodeURIComponent(n)}`)
    .join('/')
  const key = process.env.NOVA_POSHTA_API_KEY ?? ''
  const r = await fetch(
    `https://my.novaposhta.ua/orders/printMarking100x100/${list}/type/pdf/apiKey/${key}`,
  )
  if (!r.ok) throw new Error('Нова Пошта не віддала наклейку')
  return Buffer.from(await r.arrayBuffer())
}

// ── Tracking ──
export type Track = {
  status: string
  stage: 'new' | 'way' | 'ready' | 'good' | 'bad'
  until: string
  place: string
  /** When the waybill was made (NP «DateCreated», read as UTC — hours off, fine for «a day later»), ms or 0. */
  created: number
}
/** «18-05-2026 11:16:59» → ms (0 when NP sent nothing readable). */
const npDate = (s?: string) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})/.exec(s ?? '')
  return m ? Date.UTC(+m[3]!, +m[2]! - 1, +m[1]!, +m[4]!, +m[5]!) : 0
}
const STAGE = (code: unknown): Track['stage'] => {
  const c = Number(code)
  if ([9, 10, 11, 106].includes(c)) return 'good'
  if ([7, 8].includes(c)) return 'ready'
  if ([102, 103, 108, 2, 3, 105, 111].includes(c)) return 'bad'
  if (c === 1) return 'new'
  return 'way'
}
const tracks = new Map<string, { at: number; value: Track }>()

/** Where parcels are: { [number]: Track } (up to 100 a call, kept 10 minutes). */
export async function trackParcels(list: { ttn: string; phone?: string | null }[]) {
  const out: Record<string, Track> = {}
  const todo = list.filter(({ ttn }) => {
    const hit = tracks.get(ttn)
    if (hit && Date.now() - hit.at < 600_000) {
      out[ttn] = hit.value
      return false
    }
    return true
  })
  if (!todo.length || !process.env.NOVA_POSHTA_API_KEY) return out
  const data = await np<{
    Number: string
    Status?: string
    StatusCode?: string | number
    DateReturnCargo?: string
    WarehouseRecipient?: string
    DateCreated?: string
  }>('TrackingDocument', 'getStatusDocuments', {
    Documents: todo
      .slice(0, 100)
      .map(({ ttn, phone }) => ({ DocumentNumber: ttn, Phone: digits(phone ?? '') })),
  }).catch(() => [])
  for (const d of data) {
    const value: Track = {
      status: d.Status || '',
      stage: STAGE(d.StatusCode),
      until: d.DateReturnCargo || '',
      place: d.WarehouseRecipient || '',
      created: npDate(d.DateCreated),
    }
    tracks.set(d.Number, { at: Date.now(), value })
    out[d.Number] = value
  }
  return out
}
export const forgetTrack = (ttn: string) => tracks.delete(ttn)
export const trackUrl = (ttn: string) => `https://novaposhta.ua/tracking/${encodeURIComponent(ttn)}`
