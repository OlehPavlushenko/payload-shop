// The shop's marks in the admin instead of Payload's (admin.components.graphics):
// - Logo (the login page and other minimal pages): the logo uploaded in the Header global («Шапка»), or the
//   shop name as a wordmark when there is none;
// - Icon (the home link in the breadcrumbs): a small green leaf badge.
// Server components: the logo is read through the Local API (cached Header global). Styles inline (tiny).
import { Leaf } from 'lucide-react'
import React from 'react'

import type { Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

export async function ShopLogo() {
  let logo: Media | null = null
  try {
    const header = await getCachedGlobal('header', 1)()
    logo = header.logo && typeof header.logo === 'object' ? (header.logo as Media) : null
  } catch {
    logo = null
  }
  const name = process.env.SITE_NAME || 'Магазин'
  if (logo?.url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt={name}
        src={logo.url}
        style={{ display: 'block', height: 52, width: 'auto', maxWidth: 240 }}
      />
    )
  }
  return (
    <span
      style={{
        fontSize: 28,
        fontWeight: 700,
        letterSpacing: '-0.02em',
        color: 'var(--shop-green-ink)',
      }}
    >
      {name}
    </span>
  )
}

export function ShopIcon() {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: 24,
        height: 24,
        borderRadius: 7,
        background: 'var(--shop-green)',
        color: 'var(--theme-elevation-0)',
      }}
    >
      <Leaf size={14} strokeWidth={2.2} />
    </span>
  )
}
