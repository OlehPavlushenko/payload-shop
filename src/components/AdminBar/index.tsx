// Admin bar on the storefront for signed-in staff (any admin role, access/roles isStaff): the user comes from
// providers/Auth (no extra request), and the bar (./Bar, @payloadcms/admin-bar) is its own chunk loaded only then —
// buyers download nothing. Never inside a frame (theme editor preview, live preview). Mounted in the (app) layout.
'use client'

import dynamic from 'next/dynamic'
import React, { useState } from 'react'

import { isStaff } from '@/access/roles'
import { useAuth } from '@/providers/Auth'

const Bar = dynamic(() => import('./Bar').then((m) => m.AdminBarInner), { ssr: false })

export function AdminBar() {
  const { user } = useAuth()
  const [framed] = useState(() => typeof window !== 'undefined' && window.self !== window.top)
  if (framed || !user || !isStaff(user)) return null
  return <Bar />
}
