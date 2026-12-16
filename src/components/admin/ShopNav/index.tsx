// The admin's menu (admin.components.Nav, server component), one list by the shop's jobs like Shopify's:
// Головна · Замовлення (Усі, Незавершені) · Товари (Категорії й бренди, Відгуки, Постачальники) · Клієнти (Чати with the count of
// chats waiting for an answer, Покупці, Підписники, Повідомлення з сайту) · Маркетинг (Промокоди, Попапи) · Контент (Сторінки, Блог, Медіа, Шапка, Підвал) · Аналітика, and
// Налаштування at the bottom (/admin/settings, where the technical tables live too). Counts for the badges: new
// orders, buyers waiting in «Незавершені» (lib/checkout/drafts.server), reviews to moderate. Payload's own
// NavWrapper and hamburger keep the collapsing and the phone drawer; a «Вийти» link (/admin/logout). The links follow the
// user's role (access/roles JOBS); counts are read only for the places they see. On top «Пошук… Ctrl K» opens the
// quick search (components/admin/CommandPalette).
import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import type { Payload } from 'payload'
import React from 'react'

import { JOBS, can, type Job } from '@/access/roles'
import { recoveryCount } from '@/lib/checkout/drafts.server'

import { PaletteButton } from '@/components/admin/CommandPalette/PaletteButton'

import { ShopNavClient } from './ShopNavClient'
import './index.scss'
import { featureList, featureOn } from '@/lib/features'

export async function ShopNav({ payload, user }: { payload: Payload; user?: unknown }) {
  const jobs = (Object.keys(JOBS) as Job[]).filter((j) => can(user, j))
  const orders = jobs.includes('orders')
  const none = { totalDocs: 0 }
  const [
    { totalDocs: fresh },
    waiting,
    { totalDocs: reviews },
    { totalDocs: chats },
    { totalDocs: remarks },
  ] = await Promise.all([
    orders
      ? payload.count({
          collection: 'orders',
          overrideAccess: true,
          where: { status: { equals: 'processing' } },
        })
      : none,
    orders ? recoveryCount(payload) : 0,
    featureOn('reviews')
      ? payload.count({
          collection: 'reviews',
          overrideAccess: true,
          where: { status: { equals: 'pending' } },
        })
      : none,
    // Site chats where the buyer waits for an answer (collections/ChatThreads)
    orders && featureOn('chat')
      ? payload.count({
          collection: 'chat-threads',
          overrideAccess: true,
          where: { and: [{ status: { equals: 'open' } }, { needsReply: { equals: true } }] },
        })
      : none,
    // New remarks on the site nobody has taken yet (collections/Remarks)
    jobs.includes('remarks')
      ? payload.count({
          collection: 'remarks',
          overrideAccess: true,
          where: { status: { equals: 'new' } },
        })
      : none,
  ])

  return (
    <NavWrapper baseClass="nav">
      <nav className="nav__wrap shop-nav">
        {/* The quick search (components/admin/CommandPalette, also Ctrl+K / ⌘K) */}
        <PaletteButton />
        <ShopNavClient
          counts={{ fresh, waiting, reviews, chats, remarks }}
          jobs={jobs}
          off={featureList()
            .filter((f) => !f.on)
            .map((f) => f.key)}
        />
        <div className="nav__controls">
          {/* «Вийти» with a word, not only Payload's icon; a full load on purpose (the logout view clears the session) */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="shop-nav__logout" href="/admin/logout">
            <svg
              aria-hidden
              fill="none"
              height="18"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
              width="18"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Вийти
          </a>
        </div>
      </nav>
      <div className="nav__header">
        <div className="nav__header-content">
          <NavHamburger baseClass="nav" />
        </div>
      </div>
    </NavWrapper>
  )
}
