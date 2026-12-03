// The admin's menu (admin.components.Nav, server component), one list by the shop's jobs like Shopify's:
// Головна · Замовлення (Усі, Незавершені) · Товари (Категорії й бренди, Відгуки) · Клієнти (Чати with the count of
// chats waiting for an answer, Покупці, Підписники, Повідомлення з сайту) · Маркетинг (Промокоди, Попапи) · Контент (Сторінки, Блог, Медіа, Шапка, Підвал) · Аналітика, and
// Налаштування at the bottom (/admin/settings, where the technical tables live too). Counts for the badges: new
// orders, buyers waiting in «Незавершені» (lib/checkout/drafts.server), reviews to moderate. Payload's own
// NavWrapper and hamburger keep the collapsing and the phone drawer; Logout from @payloadcms/ui.
import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import { Logout } from '@payloadcms/ui'
import type { Payload } from 'payload'
import React from 'react'

import { recoveryCount } from '@/lib/checkout/drafts.server'

import { ShopNavClient } from './ShopNavClient'
import './index.scss'

export async function ShopNav({ payload }: { payload: Payload }) {
  const [{ totalDocs: fresh }, waiting, { totalDocs: reviews }, { totalDocs: chats }] = await Promise.all([
    payload.count({ collection: 'orders', overrideAccess: true, where: { status: { equals: 'processing' } } }),
    recoveryCount(payload),
    payload.count({ collection: 'reviews', overrideAccess: true, where: { status: { equals: 'pending' } } }),
    // Site chats where the buyer waits for an answer (collections/ChatThreads)
    payload.count({ collection: 'chat-threads', overrideAccess: true, where: { and: [{ status: { equals: 'open' } }, { needsReply: { equals: true } }] } }),
  ])

  return (
    <NavWrapper baseClass="nav">
      <nav className="nav__wrap shop-nav">
        <ShopNavClient counts={{ fresh, waiting, reviews, chats }} />
        <div className="nav__controls">
          <Logout />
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
