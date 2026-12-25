// The phone menu's ☰ button (client). It keeps whether the menu is open (closed on a page change — or the same page
// with other parameters — and at ≥768 px); the sheet itself (./MobileMenuPanel: sections with photos, the cabinet,
// help) is its own chunk, fetched when the browser is idle (useIdle) or on the first touch, and mounted from the first
// opening on. Uses next/dynamic, next/navigation, lucide.
'use client'

import { MenuIcon } from 'lucide-react'
import dynamic from 'next/dynamic'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header } from '@/payload-types'
import { useEarlyPress } from '@/utilities/useEarlyPress'
import { useIdle } from '@/utilities/useIdle'

export type MenuHelp = {
  phone?: string | null
  hours?: string | null
  telegram?: string | null
  viber?: string | null
  instagram?: string | null
  etsy?: string | null
}

const load = () => import('./MobileMenuPanel').then((m) => m.MobileMenuPanel)
const MobileMenuPanel = dynamic(load, { ssr: false })

interface Props {
  menu: Header['navItems']
  /** Pictures for the menu links (lib/menuThumbs.server); none when «Широке меню з фото» is off. */
  thumbs?: Record<string, MenuThumb>
  /** The shop's logo (the header's own). */
  logo?: React.ReactNode
  /** Contacts for the «Допомога» block (Footer global). */
  help?: MenuHelp
}

export function MobileMenu(props: Props) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isOpen, setIsOpen] = useState(false)
  const [used, setUsed] = useState(false)
  const idle = useIdle()
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (idle) void load()
  }, [idle])

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setIsOpen(false)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Another page (or the same page with other parameters): the menu closes (adjusted while rendering)
  const address = `${pathname}?${searchParams.toString()}`
  const [shownOn, setShownOn] = useState(address)
  if (shownOn !== address) {
    setShownOn(address)
    setIsOpen(false)
  }

  const openMenu = () => {
    setUsed(true)
    setIsOpen(true)
  }
  useEarlyPress('menu', openMenu)

  return (
    <>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label="Меню"
        className="flex size-11 items-center justify-center rounded-lg text-heading transition-colors hover:bg-muted"
        data-early="menu"
        onClick={openMenu}
        onPointerDown={() => void load()}
        ref={button}
        type="button"
      >
        <MenuIcon className="size-6" strokeWidth={1.75} />
      </button>
      {used && (
        <MobileMenuPanel
          {...props}
          isOpen={isOpen}
          returnFocus={() => button.current?.focus({ preventScroll: true })}
          setIsOpen={setIsOpen}
        />
      )}
    </>
  )
}
