// Admin live preview on the storefront: the listener (./Listener, @payloadcms/live-preview-react) is its own chunk,
// loaded only when the page is inside a frame (the admin's live preview) — a buyer's page never downloads it.
'use client'

import dynamic from 'next/dynamic'
import React, { useEffect, useState } from 'react'

const Listener = dynamic(() => import('./Listener').then((m) => m.LivePreviewInner), { ssr: false })

export const LivePreviewListener: React.FC = () => {
  const [framed, setFramed] = useState(false)
  useEffect(() => setFramed(window.self !== window.top), [])
  return framed ? <Listener /> : null
}
