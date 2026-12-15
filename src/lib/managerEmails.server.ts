// The managers' e-mail list for «Нове замовлення» letters (CheckoutSettings notify.emails — the confirmed addresses,
// comma separated, read by lib/emails.server managerNewOrder; notify.emailPending — [{ email, at }] waiting for
// their owner to confirm). An owner / manager account's own address (its login) joins at once; any other address first gets a
// letter with a signed link (HMAC of PAYLOAD_SECRET, 7 days) to /next/notify/confirm — a typo never receives buyers'
// names and phones. Admin side: globals/notifyEndpoints → components/admin/NotifySettings ManagerEmails. Writes go
// with context.notifyLists (CheckoutSettings keepNotifyLists: the settings form never overwrites these lists).
// Server only: Payload Local API, node:crypto, lib/emails.server.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'

import { JOBS } from '@/access/roles'

import { siteUrl } from './checkout/drafts.server'
import { buyerLetter } from './emails.server'
import { esc } from './html'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const WEEK = 7 * 24 * 60 * 60 * 1000

type Pending = { email: string; at: string }
type Notify = { emails?: string | null; emailPending?: unknown } & Record<string, unknown>

const listOf = (n: Notify) => [
  ...new Set(
    String(n.emails ?? '')
      .split(/[,\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => EMAIL.test(e)),
  ),
]
const pendingOf = (n: Notify): Pending[] =>
  (Array.isArray(n.emailPending) ? n.emailPending : []).filter(
    (p): p is Pending => !!p && typeof p.email === 'string' && typeof p.at === 'string',
  )

async function read(payload: Payload) {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const n = (s.notify ?? {}) as Notify
  return { n, list: listOf(n), pending: pendingOf(n) }
}

async function save(payload: Payload, n: Notify, list: string[], pending: Pending[]) {
  await payload.updateGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    data: { notify: { ...n, emails: list.join(', '), emailPending: pending } } as never,
    context: { disableRevalidate: true, notifyLists: true },
  })
}

/** Accounts that work with orders (owner, managers — access/roles JOBS.orders) with their names: offered as
 *  one-click additions, and joining without a letter (their address is their admin login) */
async function staffAccounts(payload: Payload) {
  const r = await payload.find({
    collection: 'users',
    where: { roles: { in: JOBS.orders } },
    limit: 100,
    depth: 0,
    overrideAccess: true,
    select: { email: true, name: true },
  })
  return r.docs
    .map((u) => ({
      email: String(u.email ?? '').toLowerCase(),
      name: String((u as { name?: string }).name ?? ''),
    }))
    .filter((u) => EMAIL.test(u.email))
}

const sign = (email: string, exp: number) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`manager-email:${email}:${exp}`)
    .digest('base64url')

/** What the admin block shows. */
export async function managerEmailsState(payload: Payload) {
  const { list, pending } = await read(payload)
  const staff = await staffAccounts(payload)
  const nameOf = new Map(staff.map((u) => [u.email, u.name]))
  return {
    list: list.map((email) => ({ email, name: nameOf.get(email) || null })),
    pending: pending.filter((p) => Date.parse(p.at) + WEEK > Date.now()),
    staff: staff.filter((u) => !list.includes(u.email)),
    smtp: !!process.env.SMTP_HOST,
  }
}

/** Adds an address: a staff login at once, any other after its owner confirms. */
export async function addManagerEmail(
  payload: Payload,
  raw: unknown,
): Promise<{ added?: true; pending?: true }> {
  const email = String(raw ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 200)
  if (!EMAIL.test(email)) throw new Error('Перевірте адресу пошти')
  const { n, list, pending } = await read(payload)
  if (list.includes(email)) throw new Error('Ця адреса вже в списку')
  if ((await staffAccounts(payload)).some((u) => u.email === email)) {
    await save(
      payload,
      n,
      [...list, email],
      pending.filter((p) => p.email !== email),
    )
    return { added: true }
  }
  const exp = Date.now() + WEEK
  const link = `${siteUrl()}/next/notify/confirm?e=${encodeURIComponent(email)}&x=${exp}&s=${sign(email, exp)}`
  const sent = await buyerLetter(
    payload,
    email,
    'Підтвердіть адресу для сповіщень магазину',
    'Підтвердіть адресу',
    [
      `Цю адресу (${esc(email)}) додали до сповіщень магазину про нові замовлення. У листах будуть імена й телефони покупців, тому спершу підтвердіть, що адреса ваша.`,
      'Якщо ви не чекали цього листа — просто нічого не робіть, лист більше не прийде.',
    ],
    { href: link, label: 'Підтвердити адресу' },
  )
  if (!sent)
    throw new Error('Не вдалося надіслати лист підтвердження. Перевірте налаштування пошти (SMTP).')
  await save(payload, n, list, [
    ...pending.filter((p) => p.email !== email),
    { email, at: new Date().toISOString() },
  ])
  return { pending: true }
}

/** The link from the letter: a valid, unexpired signature for an address still waiting → into the list. */
export async function confirmManagerEmail(
  payload: Payload,
  e: string,
  x: string,
  s: string,
): Promise<'ok' | 'expired' | 'bad'> {
  const email = e.trim().toLowerCase()
  const exp = Number(x)
  const want = Buffer.from(sign(email, exp))
  const got = Buffer.from(s)
  if (
    !EMAIL.test(email) ||
    !Number.isFinite(exp) ||
    want.length !== got.length ||
    !timingSafeEqual(want, got)
  )
    return 'bad'
  if (exp < Date.now()) return 'expired'
  const { n, list, pending } = await read(payload)
  if (list.includes(email)) return 'ok'
  // Removed by the owner meanwhile: the old link no longer adds it
  if (!pending.some((p) => p.email === email)) return 'bad'
  await save(
    payload,
    n,
    [...list, email],
    pending.filter((p) => p.email !== email),
  )
  return 'ok'
}

export async function removeManagerEmail(payload: Payload, raw: unknown) {
  const email = String(raw ?? '')
    .trim()
    .toLowerCase()
  const { n, list, pending } = await read(payload)
  await save(
    payload,
    n,
    list.filter((x) => x !== email),
    pending.filter((p) => p.email !== email),
  )
  return {}
}

/** A test letter to one confirmed address. */
export async function testManagerEmail(payload: Payload, raw: unknown) {
  const email = String(raw ?? '')
    .trim()
    .toLowerCase()
  const { list } = await read(payload)
  if (!list.includes(email)) throw new Error('Цієї адреси немає в списку')
  const ok = await buyerLetter(
    payload,
    email,
    'Тестовий лист магазину',
    'Сповіщення працюють',
    [
      'Це тестовий лист. Сюди приходитимуть листи про кожне нове замовлення: товари, сума, покупець і кнопка «Відкрити в адмінці».',
    ],
    { href: `${siteUrl()}/admin/collections/orders`, label: 'Відкрити замовлення' },
  )
  if (!ok) throw new Error('Не вдалося надіслати. Перевірте налаштування пошти (SMTP).')
  return {}
}
