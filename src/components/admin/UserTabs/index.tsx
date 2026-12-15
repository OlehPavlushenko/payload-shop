// Tabs above «Акаунти»: «Команда» (staff roles) · «Покупці з кабінетом» · «Усі» — links with Payload's ?where filter on
// roles (access/roles STAFF_ROLES). Client component for the users collection's beforeListTable.
'use client'

import { useSearchParams } from 'next/navigation'
import React from 'react'

import { STAFF_ROLES } from '@/access/roles'

const BASE = '/admin/collections/users'
const STAFF = STAFF_ROLES.join(',')

export function UserTabs() {
  const params = useSearchParams()
  const team = params?.get('where[roles][in]') === STAFF
  const buyers = params?.get('where[roles][not_in]') === STAFF
  const tab = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px',
    borderRadius: 999,
    fontSize: 14,
    textDecoration: 'none',
    color: 'var(--theme-text)',
    background: active ? 'var(--theme-elevation-100)' : 'transparent',
    fontWeight: active ? 600 : 400,
  })
  return (
    <nav
      aria-label="Які акаунти показати"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 12px' }}
    >
      <a href={`${BASE}?where[roles][in]=${STAFF}`} style={tab(team)}>
        Команда
      </a>
      <a href={`${BASE}?where[roles][not_in]=${STAFF}`} style={tab(buyers)}>
        Покупці з кабінетом
      </a>
      <a href={BASE} style={tab(!team && !buyers)}>
        Усі
      </a>
    </nav>
  )
}
