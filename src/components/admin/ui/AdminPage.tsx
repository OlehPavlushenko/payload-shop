// The frame of the shop's own admin pages (Довідка, Покупці, Незавершені, Аналітика, Налаштування…): Payload's
// DefaultTemplate (menu, header) around one page header — title, a line under it, actions on the right — and the
// page itself; a role without the page's job sees NoAccess instead. Data loading stays in the view (server).
// Server component; @payloadcms/next templates, access/roles, ../NoAccess; header styles in ../OrdersList.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { can, type Job } from '@/access/roles'
import { NoAccess } from '@/components/admin/NoAccess'

import '../OrdersList/index.scss'

type Props = {
  props: AdminViewServerProps
  /** Who may open the page (access/roles). */
  job: Job
  title: string
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  /** Extra class on the page box (its own styles). */
  className?: string
  children: React.ReactNode
}

export function AdminPage({ props, job, title, subtitle, actions, className, children }: Props) {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, visibleEntities, locale } = initPageResult
  if (!can(req.user, job)) return <NoAccess {...props} />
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
      <div className={`orders-list${className ? ` ${className}` : ''}`}>
        <header className="orders-list__head orders-list__head--row">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
        </header>
        {children}
      </div>
    </DefaultTemplate>
  )
}
