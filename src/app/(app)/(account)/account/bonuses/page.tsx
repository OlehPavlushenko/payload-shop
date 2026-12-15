// /account/bonuses «Бонуси»: the buyer's balance (1 бонус = 1 ₴), what is still waiting for orders to arrive, the
// rules (percent earned, the share an order may pay — CheckoutSettings.bonuses) and the history (BonusEntries:
// earned / spent / manual, the order, the state). Not signed in → /login. Payload Local API.
import configPromise from '@payload-config'
import { Sparkles } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { headers as getHeaders } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { EmptyState } from '@/components/account/EmptyState'
import { bonusSettingsOf, bonusWord } from '@/lib/bonuses'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { AccountHeading } from '@/components/account/AccountHeading'

const KIND: Record<string, string> = {
  earned: 'Нараховано',
  spent: 'Списано',
  manual: 'Від магазину',
}
const STATE: Record<string, [string, string]> = {
  active: ['діє', 'bg-primary/10 text-primary'],
  pending: ['після отримання', 'bg-amber-100 text-amber-800'],
  void: ['скасовано', 'bg-muted text-muted-foreground line-through'],
}

export default async function BonusesPage() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user || user.collection !== 'users') redirect(`/login?redirect=/account/bonuses`)
  const [settings, { docs }] = await Promise.all([
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload.find({
      collection: 'bonus-entries',
      where: { customer: { equals: user.id } },
      sort: '-createdAt',
      limit: 100,
      depth: 0,
      overrideAccess: true,
    }),
  ])
  const rules = bonusSettingsOf(settings.bonuses)
  const balance = Math.max(
    0,
    docs.filter((e) => e.status === 'active').reduce((s, e) => s + (e.amount ?? 0), 0),
  )
  const pending = docs
    .filter((e) => e.status === 'pending')
    .reduce((s, e) => s + (e.amount ?? 0), 0)

  return (
    <div className="flex flex-col gap-6">
      <AccountHeading
        text="Скільки бонусів є і як ними оплатити частину замовлення."
        title="Бонуси"
      />
      <section className="flex flex-col gap-4 rounded-(--radius) bg-[linear-gradient(135deg,var(--brand),var(--brand-ink))] p-6 text-white md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm opacity-90">
            <Sparkles aria-hidden className="size-4" /> Ваші бонуси
          </p>
          <p className="font-heading text-[2.6rem] leading-none font-bold tabular-nums">
            {bonusWord(Math.round(balance / 100))}
          </p>
          <p className="mt-2 text-sm opacity-90">
            = {formatUAH(balance)} знижки на наступні замовлення
          </p>
        </div>
        <p className="min-h-5 text-sm opacity-90">
          {pending > 0
            ? `Ще +${bonusWord(Math.round(pending / 100))} — коли отримаєте замовлення`
            : ''}
        </p>
      </section>

      <p className="text-sm text-muted-foreground">
        {rules.enabled
          ? `За кожне замовлення — ${rules.percent}% бонусами. Ними можна оплатити до ${rules.maxShare}% наступного замовлення: поставте галочку «Списати бонуси» при оформленні.`
          : 'Бонусна програма зараз на паузі.'}
      </p>

      {docs.length ? (
        <section
          aria-label="Історія бонусів"
          className="overflow-hidden rounded-(--radius) border bg-card"
        >
          <ul className="divide-y">
            {docs.map((e) => {
              const [state, tone] = STATE[e.status ?? 'active'] ?? STATE.active
              return (
                <li className="flex items-center gap-4 px-4 py-3 text-sm" key={e.id}>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <b className="text-heading">{KIND[e.kind] ?? e.kind}</b>
                    <span className="text-xs text-muted-foreground">
                      {new Date(e.createdAt).toLocaleDateString('uk-UA', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                      {e.orderNumber ? (
                        <>
                          {' · '}
                          <Link
                            className="text-primary underline-offset-4 hover:underline"
                            href="/orders"
                          >
                            замовлення №{e.orderNumber}
                          </Link>
                        </>
                      ) : e.note ? (
                        ` · ${e.note}`
                      ) : null}
                    </span>
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs whitespace-nowrap', tone)}>
                    {state}
                  </span>
                  <b
                    className={cn(
                      'w-20 text-right whitespace-nowrap tabular-nums',
                      (e.amount ?? 0) < 0 ? 'text-sale' : 'text-primary',
                    )}
                  >
                    {(e.amount ?? 0) > 0 ? '+' : '−'}
                    {Math.abs(Math.round((e.amount ?? 0) / 100))}
                  </b>
                </li>
              )
            })}
          </ul>
        </section>
      ) : (
        <EmptyState
          cta="До каталогу"
          href="/shop"
          icon={Sparkles}
          text={`За перше замовлення отримаєте ${rules.percent}% бонусами.`}
          title="Бонусів поки немає"
        />
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'Бонуси', robots: { index: false } }
