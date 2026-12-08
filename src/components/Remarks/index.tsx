// «Зауваження» on the storefront — the gate: only a signed-in staff member with the job «remarks» (access/roles:
// a tester or anyone of the team) gets the layer, loaded as its own chunk (./Layer), so buyers download nothing.
// Never inside a frame (the theme editor's preview, live preview). Mounted in the (app) layout; uses providers/Auth.
'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

import { can } from '@/access/roles'
import { useAuth } from '@/providers/Auth'

const Layer = dynamic(() => import('./Layer').then((m) => m.RemarksLayer), { ssr: false })

export function Remarks() {
  const { user } = useAuth()
  const pathname = usePathname()
  // Rendered only after the user is known (the client), so reading window here can't differ from the server's null
  const [framed] = useState(() => typeof window !== 'undefined' && window.self !== window.top)
  if (framed || !can(user, 'remarks')) return null
  // Remounted per page: its own remarks and a fresh state
  return <Layer key={pathname} />
}
