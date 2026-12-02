// The top of the admin menu (beforeNavLinks): «Огляд» (the admin home), «Замовлення» with how many are new, «Повернення» with how many buyers wait (lib/checkout/drafts.server),
// «Клієнти» (/admin/customers), «Аналітика» (/admin/analytics) — the manager's everyday places, above the grouped collections. Server component
// (counts new orders with the Payload Local API); styled with Payload's nav tokens.
import type { Payload } from 'payload'
import React from 'react'

import { recoveryCount } from '@/lib/checkout/drafts.server'

export async function NavLinks({ payload }: { payload: Payload }) {
  const [{ totalDocs: fresh }, waiting] = await Promise.all([
    payload.count({ collection: 'orders', overrideAccess: true, where: { status: { equals: 'processing' } } }),
    recoveryCount(payload),
  ])
  const links = [
    { href: '/admin', label: 'Огляд' },
    { href: '/admin/collections/orders', label: 'Замовлення', badge: fresh },
    { href: '/admin/recovery', label: 'Повернення', badge: waiting },
    { href: '/admin/customers', label: 'Клієнти' },
    { href: '/admin/analytics', label: 'Аналітика' },
  ]
  return (
    <nav aria-label="Головне" className="shop-nav">
      {links.map((l) => (
        <a href={l.href} key={l.href}>
          <span>{l.label}</span>
          {!!l.badge && <b aria-label={`нових: ${l.badge}`}>{l.badge}</b>}
        </a>
      ))}
      <style>{`
        .shop-nav { display: grid; gap: 2px; margin: 0 0 18px; padding-bottom: 14px; border-bottom: 1px solid var(--theme-elevation-100); }
        .shop-nav a { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; margin: 0 -10px; border-radius: 6px; color: var(--theme-text); text-decoration: none; font-weight: 600; }
        .shop-nav a:hover { background: var(--theme-elevation-100); }
        .shop-nav b { min-width: 22px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--theme-error-500); color: #fff; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; }
      `}</style>
    </nav>
  )
}
