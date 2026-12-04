// «Немає доступу» for the shop's own admin views (Незавершені, Покупці, Аналітика…) when the user's role doesn't
// cover them (access/roles): the admin's frame (DefaultTemplate) with a short note and a link home. The views use
// overrideAccess for their reads, so they must check the role themselves and render this instead.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

export function NoAccess({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <div className="gutter--left gutter--right" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 style={{ marginBottom: 8 }}>Немає доступу</h1>
        <p style={{ color: 'var(--theme-elevation-600)', marginBottom: 20, maxWidth: 560 }}>
          Цей розділ не входить у вашу роль. Якщо він потрібен для роботи — попросіть власника магазину додати роль у
          «Налаштування → Акаунти».
        </p>
        <Link href="/admin">← На головну</Link>
      </div>
    </DefaultTemplate>
  )
}
