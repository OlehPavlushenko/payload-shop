// «Незавершені замовлення» in the admin (/admin/recovery, a custom view; like the BioHarmony dashboard's tab): the
// buyers who started a checkout but didn't finish, to call or send a link —
// - unfinished checkouts (CheckoutDrafts): «Просить передзвонити», «Не підтвердив замовлення»;
// - orders whose card was declined («Картка не пройшла») or not paid for over 30 minutes («Не завершив оплату»).
// Tabs: Потрібно опрацювати, Заплановані (calls set for later), Передзвонити, Картка не пройшла, Не підтвердили,
// Не оплатили, Опрацьовані; each row has the buyer, the source, the goods, the sum, the last call and the actions
// (RecoveryActions: the call window — QR to dial, messengers, a ready message, the call's result — the link
// for the buyer, «Опрацьовано»). Below: «Повернуто магазином» — orders the shop
// brought back in 30 days (after a call, by the link, cash on delivery instead of the card). Uses the Payload
// Local API, ui/AdminPage, ../Pager (25 a page), lib/attribution, lib/checkout (drafts.server, orderPay.server, orderLines); styles in ./index.scss.
import type { AdminViewServerProps } from 'payload'

import { can } from '@/access/roles'
import Link from 'next/link'
import { NoAccess } from '@/components/admin/NoAccess'
import { featureOn } from '@/lib/features'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { Pager } from '@/components/admin/Pager'
import React from 'react'
import { ChosenTab } from '@/components/admin/ui/ChosenTab'

import { OUTCOMES } from '@/collections/CheckoutDrafts'
import { asLog, CONTACT_OUTCOMES, type ContactEntry } from '@/lib/checkout/contactLog'
import { CHANNELS, type Channel } from '@/lib/attribution'
import { resumeUrl, siteUrl, type DraftLine } from '@/lib/checkout/drafts.server'
import { thankYouPath } from '@/lib/checkout/orderPay.server'
import type { OrderLine } from '@/lib/checkout/orderLines'

import { RecoveryActions } from './RecoveryActions'
import '../OrdersList/index.scss'
import './index.scss'
import { cityShort, firstParam, kyivTime, uahWhole } from '@/lib/admin/format'

type Entry = {
  id: string
  kind: 'draft' | 'order'
  docId: number
  reason: 'callback' | 'not_confirmed' | 'card_failed' | 'not_paid'
  open: boolean
  at: string
  name: string
  phone: string
  email: string
  city: string
  source: string
  items: string
  sum: number
  link: string
  orderNumber?: number | null
  outcome?: string | null
  /** The draft number (#D35) or the order number (№1014) shown in the call window. */
  ref: string
  log: ContactEntry[]
  /** «Передзвонити пізніше»: hidden from the work list till then. */
  until: string | null
}

const REASONS: Record<Entry['reason'], [string, string]> = {
  callback: ['Просить передзвонити', 'bad'],
  card_failed: ['Картка не пройшла', 'bad'],
  not_confirmed: ['Не підтвердив замовлення', 'warn'],
  not_paid: ['Не завершив оплату', 'warn'],
}
const now = () => Date.now()
const later = (e: Entry) => !!e.until && Date.parse(e.until) > now()
const TABS = [
  { key: 'open', label: 'Потрібно опрацювати', test: (e: Entry) => e.open && !later(e) },
  { key: 'planned', label: 'Заплановані', test: (e: Entry) => e.open && later(e) },
  { key: 'callback', label: 'Передзвонити', test: (e: Entry) => e.open && e.reason === 'callback' },
  {
    key: 'card',
    label: 'Картка не пройшла',
    test: (e: Entry) => e.open && e.reason === 'card_failed',
  },
  {
    key: 'unconfirmed',
    label: 'Не підтвердили',
    test: (e: Entry) => e.open && e.reason === 'not_confirmed',
  },
  { key: 'unpaid', label: 'Не оплатили', test: (e: Entry) => e.open && e.reason === 'not_paid' },
  { key: 'done', label: 'Опрацьовані', test: (e: Entry) => !e.open },
]
const HOW: Record<string, string> = {
  call: 'Після дзвінка',
  link: 'За посиланням',
  cod: 'Накладений замість картки',
}

const uah = uahWhole
const when = (s: string) => kyivTime(s)
const ago = (s: string) => {
  const h = Math.floor((Date.now() - new Date(s).getTime()) / 3600_000)
  return h < 1 ? 'менше години' : h < 48 ? `${h} год` : `${Math.floor(h / 24)} дн`
}
/** The moment `ms` before this request, as an ISO string for a where clause. */
const isoAgo = (ms: number) => new Date(Date.now() - ms).toISOString()
const one = firstParam

const PER_PAGE = 25

export async function Recovery(props: AdminViewServerProps) {
  const { initPageResult, searchParams } = props
  if (!can(initPageResult.req.user, 'orders')) return <NoAccess {...props} />
  if (!featureOn('recovery'))
    return (
      <AdminPage className="recovery" job="orders" props={props} title="Незавершені замовлення">
        <p>
          Додаток «Незавершені» вимкнено. Увімкнути:{' '}
          <Link href="/admin/apps">Налаштування → Додатки</Link>.
        </p>
      </AdminPage>
    )
  const { req } = initPageResult
  const payload = req.payload
  const since = isoAgo(30 * 86400_000)
  const halfHourAgo = isoAgo(30 * 60_000)

  const [drafts, failed, recovered] = await Promise.all([
    payload.find({
      collection: 'checkout-drafts',
      where: {
        and: [{ state: { in: ['open', 'handled'] } }, { updatedAt: { greater_than_equal: since } }],
      },
      sort: '-updatedAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'orders',
      where: {
        and: [
          { createdAt: { greater_than_equal: since } },
          { status: { not_in: ['cancelled', 'refunded'] } },
          { 'payment.type': { equals: 'card' } },
          {
            or: [
              { paymentStatus: { equals: 'failed' } },
              {
                and: [
                  { paymentStatus: { equals: 'pending' } },
                  { createdAt: { less_than: halfHourAgo } },
                ],
              },
            ],
          },
        ],
      },
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'orders',
      where: {
        and: [
          { createdAt: { greater_than_equal: since } },
          { 'recovery.recovered': { exists: true } },
          { 'recovery.recovered': { not_equals: null } },
        ],
      },
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { orderNumber: true, amount: true, createdAt: true, recovery: true, status: true },
    }),
  ])

  // A draft whose buyer has ordered since (same phone, another session) isn't waiting for a call any more
  const phones = [...new Set(drafts.docs.map((d) => d.phone).filter((x): x is string => !!x))]
  const ordered = phones.length
    ? await payload.find({
        collection: 'orders',
        where: {
          and: [{ 'contact.phone': { in: phones } }, { createdAt: { greater_than_equal: since } }],
        },
        pagination: false,
        depth: 0,
        overrideAccess: true,
        select: { contact: true, createdAt: true },
      })
    : { docs: [] }
  const orderedAfter = (d: (typeof drafts.docs)[number]) =>
    ordered.docs.some((o) => o.contact?.phone === d.phone && o.createdAt >= d.createdAt)

  const entries: Entry[] = [
    ...drafts.docs
      .filter((d) => !orderedAfter(d))
      .map((d) => ({
        id: `d${d.id}`,
        kind: 'draft' as const,
        docId: d.id,
        reason: (d.reason === 'callback' ? 'callback' : 'not_confirmed') as Entry['reason'],
        open: d.state === 'open',
        at: d.callbackAt ?? d.updatedAt,
        name: d.fullName ?? '',
        phone: d.phone ?? '',
        email: d.email ?? '',
        city: d.city ?? '',
        source: [CHANNELS[(d.channel ?? 'direct') as Channel], d.campaign]
          .filter(Boolean)
          .join(' · '),
        items: ((d.items ?? []) as DraftLine[]).map((l) => `${l.title} × ${l.quantity}`).join(', '),
        sum: d.subtotal ?? 0,
        link: d.token ? resumeUrl(d.key, d.token) : '',
        outcome: OUTCOMES.find((o) => o.value === d.outcome)?.label ?? null,
        ref: `#D${d.id}`,
        log: asLog(d.contactLog),
        until: d.callAgainAt ?? null,
      })),
    ...failed.docs.map((o) => ({
      id: `o${o.id}`,
      kind: 'order' as const,
      docId: o.id,
      reason: (o.paymentStatus === 'failed' ? 'card_failed' : 'not_paid') as Entry['reason'],
      open: !o.recovery?.handled,
      at: o.updatedAt,
      name: o.contact?.fullName ?? '',
      phone: o.contact?.phone ?? '',
      email: o.customerEmail ?? '',
      city: cityShort(o.delivery?.city),
      source: [CHANNELS[(o.source?.channel ?? 'direct') as Channel], o.source?.utmCampaign]
        .filter(Boolean)
        .join(' · '),
      items: ((o.lines ?? []) as OrderLine[]).map((l) => `${l.title} × ${l.quantity}`).join(', '),
      sum: o.amount ?? 0,
      link: `${siteUrl()}${thankYouPath(o)}`,
      orderNumber: o.orderNumber,
      ref: `№${o.orderNumber}`,
      log: asLog(o.recovery?.log),
      until: o.recovery?.callAgainAt ?? null,
    })),
  ].sort(
    (a, b) =>
      Number(b.reason === 'callback') - Number(a.reason === 'callback') || b.at.localeCompare(a.at),
  )

  const tab = TABS.find((t) => t.key === one(searchParams?.tab)) ?? TABS[0]
  const inTab = entries.filter(tab.test)
  const pages = Math.max(1, Math.ceil(inTab.length / PER_PAGE))
  const page = Math.min(pages, Math.max(1, Number(one(searchParams?.page)) || 1))
  const shown = inTab.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const pageLink = (p: number) =>
    `/admin/recovery?${new URLSearchParams({ ...(tab.key !== 'open' ? { tab: tab.key } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`
  const back = recovered.docs.filter((o) => o.status !== 'cancelled')
  const backSum = back.reduce((s, o) => s + (o.amount ?? 0), 0)

  return (
    <AdminPage
      className="recovery"
      job="orders"
      props={props}
      subtitle="Ті, хто почав оформлення, але не завершив: подзвоніть або надішліть посилання. За останні 30 днів."
      title="Незавершені замовлення"
    >
      <nav aria-label="Що сталося" className="orders-list__tabs">
        {TABS.map((t) => (
          <a
            aria-current={t.key === tab.key ? 'page' : undefined}
            href={`/admin/recovery${t.key === 'open' ? '' : `?tab=${t.key}`}`}
            key={t.key}
          >
            {t.label} <span>{entries.filter(t.test).length}</span>
          </a>
        ))}
      </nav>
      <ChosenTab />

      <div className="orders-list__card">
        <div className="orders-list__scroll">
          <table className="orders-list__plain orders-list__cards">
            <thead>
              <tr>
                <th>Що сталося</th>
                <th>Покупець</th>
                <th>Товари</th>
                <th className="is-num">Сума</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => {
                const [label, tone] = REASONS[e.reason]
                return (
                  <tr className="is-static" key={e.id}>
                    <td>
                      <span className={`op-badge op-badge--${tone}`}>{label}</span>
                      <small>
                        {when(e.at)}
                        {e.orderNumber ? ` · №${e.orderNumber}` : ''}
                      </small>
                      {e.open && e.reason === 'callback' && !e.log.length && (
                        <small className="recovery__wait">чекає на дзвінок {ago(e.at)}</small>
                      )}
                      {e.log.length > 0 && <LastCall entry={e.log[e.log.length - 1]} />}
                      {!e.open && e.outcome && <small>Результат: {e.outcome}</small>}
                    </td>
                    <td>
                      <b>{e.name || 'Без імені'}</b>
                      <small>{e.phone}</small>
                      {e.email && <small>{e.email}</small>}
                      {e.city && <small>{e.city}</small>}
                      {e.source && <small>Джерело: {e.source}</small>}
                    </td>
                    <td className="recovery__items">{e.items}</td>
                    <td className="is-num">
                      <b>{uah(e.sum)}</b>
                    </td>
                    <td className="is-actions">
                      <RecoveryActions
                        docId={e.docId}
                        email={e.email}
                        firstName={e.name.split(' ')[0]}
                        log={e.log}
                        name={e.name}
                        refLabel={e.ref}
                        items={e.items}
                        kind={e.kind}
                        link={e.link}
                        open={e.open}
                        phone={e.phone}
                        reason={e.reason}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!shown.length && <p className="orders-list__empty">Тут порожньо — усіх опрацьовано.</p>}
        </div>
      </div>
      {inTab.length > 0 && (
        <Pager href={pageLink} page={page} perPage={PER_PAGE} total={inTab.length} />
      )}

      <section className="orders-list__card recovery__back">
        <header>
          <div>
            <h2>Повернуто магазином</h2>
            <p>За 30 днів: замовлення, які інакше загубилися б.</p>
          </div>
          <div className="recovery__total">
            <b>{uah(backSum)}</b>
            <small>
              {back.length}{' '}
              {back.length === 1
                ? 'замовлення'
                : back.length < 5 && back.length > 1
                  ? 'замовлення'
                  : 'замовлень'}
            </small>
          </div>
        </header>
        {back.length > 0 && (
          <table className="orders-list__plain">
            <tbody>
              {back.map((o) => (
                <tr key={o.id}>
                  <td>
                    <a className="orders-list__num" href={`/admin/collections/orders/${o.id}`}>
                      №{o.orderNumber}
                    </a>
                  </td>
                  <td>{HOW[o.recovery?.recovered ?? ''] ?? ''}</td>
                  <td>{when(o.createdAt)}</td>
                  <td className="is-num">
                    <b>{uah(o.amount ?? 0)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AdminPage>
  )
}

// The last call under the row's status: «Не відповів · 1 груд., 10:39» or «Передзвонити 3 груд., 10:00»
function LastCall({ entry }: { entry: ContactEntry }) {
  return (
    <small className={entry.outcome === 'later' ? 'recovery__next' : undefined}>
      {entry.outcome === 'later' && entry.until
        ? `Передзвонити ${when(entry.until)}`
        : `${CONTACT_OUTCOMES[entry.outcome]} · ${when(entry.at)}`}
    </small>
  )
}
