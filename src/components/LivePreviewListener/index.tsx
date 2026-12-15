// Admin live preview on the storefront: the listener (./Listener, @payloadcms/live-preview-react) is its own chunk,
// loaded only when the page is inside a frame (the admin's live preview) — a buyer's page never downloads it.
'use client'

import dynamic from 'next/dynamic'
import React, { useSyncExternalStore } from 'react'

const Listener = dynamic(() => import('./Listener').then((m) => m.LivePreviewInner), { ssr: false })

const noSubscribe = () => () => {}

export const LivePreviewListener: React.FC = () => {
  // Read once on the client (the server and the first hydration pass say «not framed»)
  const framed = useSyncExternalStore(
    noSubscribe,
    () => window.self !== window.top,
    () => false,
  )
  return framed ? <Listener /> : null
}
