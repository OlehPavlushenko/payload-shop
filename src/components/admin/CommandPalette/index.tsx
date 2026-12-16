// The admin's quick search (admin.components.providers): Ctrl+K / ⌘K anywhere in the admin, or the nav's «Пошук…»
// button (./PaletteButton, it sends the `shop:palette` event), opens ./Palette — orders by number / phone / ТТН,
// products, buyers, the menu's sections and «create» actions this role may use (GET /next/admin-search). Only for a
// signed-in staff member; Ctrl+K inside a rich-text editor stays the editor's «link» key. The key is read by its place
// (KeyK), so it works with the Ukrainian layout too («л»). The window's code loads
// on the first opening (next/dynamic). Uses Payload's useAuth, access/roles.
'use client'

import { useAuth } from '@payloadcms/ui'
import dynamic from 'next/dynamic'
import React, { useEffect, useState } from 'react'

import { isStaff } from '@/access/roles'

import { PALETTE_EVENT } from './event'
import './index.scss'

const Palette = dynamic(() => import('./Palette').then((m) => m.Palette), { ssr: false })

export function CommandPalette({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth()
  const staff = isStaff(user)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!staff) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== 'KeyK') return
      // Lexical's own Ctrl+K (insert a link) inside the rich-text editor
      if ((e.target as HTMLElement | null)?.closest?.('[contenteditable="true"]')) return
      e.preventDefault()
      setOpen((o) => !o)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(PALETTE_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(PALETTE_EVENT, onOpen)
    }
  }, [staff])

  return (
    <>
      {children}
      {staff && open && <Palette onClose={() => setOpen(false)} />}
    </>
  )
}
