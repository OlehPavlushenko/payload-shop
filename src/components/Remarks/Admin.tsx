// «Зауваження» inside the admin (admin.components.providers): the same layer as on the storefront (./Layer: the tab
// on the right edge, «Позначити місце», pins, replies) for a staff member with the job «remarks» — anyone of the team,
// and a tester who was also given another role to check that part of the admin. The remark keeps the admin page's
// address (/admin/…), so its link in «Зауваження» opens that admin page with the pin. Below 1024 px the tab is a
// slim translucent tab on the left edge, in the side margin (compactTab: the admin has controls on the right edge). Not inside frames (live
// preview, the theme editor). Styles: ./admin.css (only the utilities the layer uses). Uses Payload's useAuth.
'use client'

import { useAuth } from '@payloadcms/ui'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

import { can } from '@/access/roles'

import './admin.css'

const Layer = dynamic(() => import('./Layer').then((m) => m.RemarksLayer), { ssr: false })

export function AdminRemarks({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth()
  const pathname = usePathname()
  // Known only in the browser; the layer is client-only (ssr: false), so the server's «false» changes nothing it renders
  const [framed] = useState(() => typeof window !== 'undefined' && window.self !== window.top)
  const on = !framed && can(user, 'remarks') && !pathname.startsWith('/admin/login')
  return (
    <>
      {children}
      {/* Remounted per page: its own remarks and a fresh state */}
      {on && <Layer compactTab key={pathname} />}
    </>
  )
}
