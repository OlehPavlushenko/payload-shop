// «Пошук… Ctrl K» at the top of the admin menu (components/admin/ShopNav): opens the quick search (./index) through the
// `shop:palette` event, for those who don't know the keys. Shows «⌘K» on a Mac (read in the browser with
// useSyncExternalStore; the server and the first paint say «Ctrl K»). Uses lucide-react.
'use client'

import { Search } from 'lucide-react'
import React, { useSyncExternalStore } from 'react'

import { PALETTE_EVENT } from './event'

const noop = () => () => {}
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export function PaletteButton() {
  const mac = useSyncExternalStore(noop, isMac, () => false)
  return (
    <button
      aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
      className="cp-button"
      onClick={() => window.dispatchEvent(new Event(PALETTE_EVENT))}
      type="button"
    >
      <Search aria-hidden size={16} strokeWidth={1.8} />
      <span>Пошук…</span>
      <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
  )
}
