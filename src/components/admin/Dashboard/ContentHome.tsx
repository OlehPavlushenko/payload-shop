// The admin home for a content manager (role «editor», access/roles), who doesn't work with orders or buyers: what
// needs them — reviews to moderate, products running out, product / page / article drafts — and quick actions
// (new product, new article, media, discounts, menu). No money, no orders. Uses the Payload Local API; the look is
// the dashboard's (./index.scss).
import Link from 'next/link'
import type { Payload } from 'payload'
import React from 'react'
import { LOW_STOCK } from '@/lib/stock'

const C = '/admin/collections'

const ACTIONS = [
  { href: `${C}/products/create`, label: 'Додати товар' },
  { href: `${C}/posts/create`, label: 'Нова стаття в блог' },
  { href: `${C}/media`, label: 'Медіа' },
  { href: `${C}/discounts`, label: 'Знижки й промокоди' },
  { href: '/admin/globals/header', label: 'Шапка й меню' },
  { href: `${C}/pages`, label: 'Сторінки' },
]

export async function ContentHome({ payload, name }: { payload: Payload; name?: string | null }) {
  const draft = { _status: { equals: 'draft' } } as const
  const [reviews, low, products, pages, posts] = await Promise.all([
    payload.count({
      collection: 'reviews',
      overrideAccess: true,
      where: { status: { equals: 'pending' } },
    }),
    payload.find({
      collection: 'products',
      where: {
        and: [
          { enableVariants: { not_equals: true } },
          { inventory: { less_than_equal: LOW_STOCK } },
          { _status: { equals: 'published' } },
        ],
      },
      sort: 'inventory',
      limit: 6,
      depth: 0,
      overrideAccess: true,
      select: { title: true, inventory: true },
    }),
    payload.count({ collection: 'products', overrideAccess: true, where: draft }),
    payload.count({ collection: 'pages', overrideAccess: true, where: draft }),
    payload.count({ collection: 'posts', overrideAccess: true, where: draft }),
  ])
  const drafts = `where[or][0][and][0][_status][equals]=draft`
  const tasks = [
    {
      n: reviews.totalDocs,
      label: 'Відгуки на перевірці',
      href: `${C}/reviews?where[or][0][and][0][status][equals]=pending`,
      tone: 'warn',
    },
    {
      n: products.totalDocs,
      label: 'Товари-чернетки (не видно на сайті)',
      href: `${C}/products?${drafts}`,
      tone: 'muted',
    },
    { n: pages.totalDocs, label: 'Сторінки-чернетки', href: `${C}/pages?${drafts}`, tone: 'muted' },
    { n: posts.totalDocs, label: 'Статті-чернетки', href: `${C}/posts?${drafts}`, tone: 'muted' },
  ]

  return (
    <div className="shop-dash">
      <header className="shop-dash__head">
        <div>
          <h1>Головна</h1>
          <p className="shop-dash__sub">
            {name ? `${name}, ` : ''}товари, контент і маркетинг магазину
          </p>
        </div>
      </header>

      <section className="shop-dash__tasks" aria-label="Потребує уваги">
        {tasks.map((t) => (
          <a
            className={`shop-dash__task ${t.n ? `is-${t.tone}` : 'is-zero'}`}
            href={t.href}
            key={t.label}
          >
            <b>{t.n}</b>
            <span>{t.label}</span>
          </a>
        ))}
        <div
          className={`shop-dash__task ${low.docs.length ? 'is-warn' : 'is-zero'} shop-dash__task--stock`}
        >
          <b>{low.totalDocs}</b>
          <span>
            Закінчуються (≤ {LOW_STOCK} шт.)
            {low.docs.length > 0 && (
              <small>
                {low.docs.map((p, i) => (
                  <React.Fragment key={p.id}>
                    {i > 0 && ' · '}
                    <a href={`${C}/products/${p.id}`}>
                      {p.title} — {p.inventory ?? 0}
                    </a>
                  </React.Fragment>
                ))}
              </small>
            )}
          </span>
        </div>
      </section>

      <section className="shop-dash__card">
        <h2>Швидкі дії</h2>
        <div className="shop-dash__actions">
          {ACTIONS.map((a) => (
            <Link href={a.href} key={a.href}>
              {a.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
