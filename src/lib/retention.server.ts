// Data retention: what piles up with traffic is deleted after a while, the shop's records are kept.
// - Guest carts and carts already bought: 30 days after the last change (a signed-in buyer's open cart stays).
// - Unfinished checkouts (CheckoutDrafts: names and phones): 90 days — «Незавершені» is worked within days.
// - Site chats: a year after the last message. Form submissions: a year.
// - «Історія змін» (ChangeLog), «Журнал SMS» (sms-log): a year. «Журнал ШІ» (ai-usage): 13 months (this month vs a year ago).
// - ProductStats: 13 months of daily rows (one row per product per day, so it grows with the catalogue, not with
//   visitors; 13 months keep «this month vs the same month last year»).
// - Empty drafts: opening «Створити» on products, posts or pages saves a draft at once (autosave); one never given a
//   title and untouched for a day is removed (its latest version is checked too: lib/drafts.server).
// - Never deleted: orders, transactions, reviews, subscribers, customers, discounts, gift cards. Orders whose card
//   payment never came are CANCELLED after 3 days (stock back: lib/checkout/staleOrders.server), not deleted.
// Run nightly by the Payload job «pruneOldData» (src/jobTasks) and by `pnpm prune`. Deletes in batches by
// id through the Local API (hooks run). Uses only payload.
import type { CollectionSlug, Payload, Where } from 'payload'

import { optimizeDb } from '@/lib/db/optimize.server'
import { cancelStaleOrders } from '@/lib/checkout/staleOrders.server'
import { latestDraftTitles } from '@/lib/drafts.server'

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()

export const RETENTION_DAYS = {
  carts: 30,
  checkoutDrafts: 90,
  chats: 365,
  formSubmissions: 365,
  productStats: 400,
  speedStats: 400,
  changeLog: 365,
  aiUsage: 400,
  smsLog: 365,
  /** «Повідомити про наявність» by e-mail that never came back: a stale wish, and personal data */
  stockEmails: 365,
} as const

type Rule = { collection: CollectionSlug; where: () => Where; label: string; drafts?: boolean }

const RULES: Rule[] = [
  {
    collection: 'carts',
    label: 'кошики',
    where: (): Where => {
      const old: Where = { updatedAt: { less_than: ago(RETENTION_DAYS.carts) } }
      const done: Where = {
        or: [{ customer: { exists: false } }, { purchasedAt: { exists: true } }],
      }
      return { and: [old, done] }
    },
  },
  {
    collection: 'checkout-drafts',
    label: 'незавершені оформлення',
    where: () => ({ updatedAt: { less_than: ago(RETENTION_DAYS.checkoutDrafts) } }),
  },
  {
    collection: 'chat-threads',
    label: 'чати',
    where: () => ({ updatedAt: { less_than: ago(RETENTION_DAYS.chats) } }),
  },
  {
    collection: 'form-submissions',
    label: 'заявки з форм',
    where: () => ({ createdAt: { less_than: ago(RETENTION_DAYS.formSubmissions) } }),
  },
  {
    collection: 'change-log',
    label: 'історія змін',
    where: () => ({ createdAt: { less_than: ago(RETENTION_DAYS.changeLog) } }),
  },
  {
    collection: 'ai-usage',
    label: 'журнал ШІ',
    where: () => ({ createdAt: { less_than: ago(RETENTION_DAYS.aiUsage) } }),
  },
  {
    collection: 'sms-log',
    label: 'журнал SMS',
    where: () => ({ createdAt: { less_than: ago(RETENTION_DAYS.smsLog) } }),
  },
  {
    collection: 'product-watches',
    label: 'старі e-mail підписки на наявність',
    where: (): Where => ({
      and: [
        { email: { exists: true } },
        { createdAt: { less_than: ago(RETENTION_DAYS.stockEmails) } },
      ],
    }),
  },
  {
    collection: 'product-stats',
    label: 'статистика товарів',
    where: () => ({ day: { less_than: ago(RETENTION_DAYS.productStats).slice(0, 10) } }),
  },
  {
    collection: 'speed-stats',
    label: 'швидкість сайту',
    where: () => ({ day: { less_than: ago(RETENTION_DAYS.speedStats).slice(0, 10) } }),
  },
  ...(['products', 'posts', 'pages'] as const).map((collection): Rule => ({
    collection,
    label: `порожні чернетки (${collection})`,
    drafts: true,
    where: (): Where => ({
      and: [
        { _status: { equals: 'draft' } },
        { or: [{ title: { exists: false } }, { title: { equals: '' } }] },
        { updatedAt: { less_than: ago(1) } },
      ],
    }),
  })),
]

/** Deletes what is past its time; returns how many of each were removed. */
export async function pruneOldData(payload: Payload): Promise<Record<string, number>> {
  const removed: Record<string, number> = {}
  // Unpaid card orders give their stock back (cancelled, never deleted)
  removed['скасовано неоплачених замовлень'] = await cancelStaleOrders(payload).catch((e) => {
    payload.logger.warn(`stale orders: ${(e as Error).message}`)
    return 0
  })
  for (const rule of RULES) {
    if (!payload.collections[rule.collection]) continue
    let n = 0
    const kept: (number | string)[] = []
    for (;;) {
      const { docs } = await payload.find({
        collection: rule.collection,
        where: kept.length ? { and: [rule.where(), { id: { not_in: kept } }] } : rule.where(),
        limit: 200,
        depth: 0,
        pagination: false,
        select: {},
        overrideAccess: true,
      })
      if (!docs.length) break
      // An «empty» draft whose latest version has a title is being worked on: keep it
      const titled = rule.drafts
        ? await latestDraftTitles(
            payload,
            rule.collection,
            docs.map((d) => d.id),
          )
        : new Set<number | string>()
      kept.push(...titled)
      const ids = docs.map((d) => d.id).filter((id) => !titled.has(id))
      if (ids.length)
        await payload.delete({
          collection: rule.collection,
          where: { id: { in: ids } },
          overrideAccess: true,
          context: { disableRevalidate: true },
        })
      n += ids.length
      if (docs.length < 200) break
    }
    removed[rule.label] = n
  }
  // Fresh planner statistics after the deletes (lib/db/optimize.server)
  await optimizeDb(payload)
  return removed
}
