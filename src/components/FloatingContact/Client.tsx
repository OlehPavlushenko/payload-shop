// Floating contact button (client): a round accent button in the bottom-right corner that opens a small list of
// channels above it (Telegram, Viber, a call, Instagram). It rises above whatever bar is fixed at the bottom of the
// screen on its side (utilities/useFloatingLift: [data-floating-bottom] bars) by a transform (no layout work), hides
// while the cookie banner is open and on checkout,
// respects the safe area, Esc / click outside close the list, focus goes to the first channel, reduced motion
// turns the animation off. With the site chat on, «Написати в чат» comes first and opens components/Chat/ChatWindow;
// unread answers show as a red count on the button. Uses next/navigation and lucide-react icons.
'use client'

import { Instagram, MessageCircle, MessagesSquare, Phone, Send, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import dynamic from 'next/dynamic'
import React, { useEffect, useId, useRef, useState } from 'react'

import type { ChatConfig } from '@/components/Chat/ChatWindow'
import { useIdle } from '@/utilities/useIdle'
import { cn } from '@/utilities/cn'
import { useFloatingLift } from '@/utilities/useFloatingLift'

// The chat window is its own chunk, mounted once the page is idle (or at once when opened)
const ChatWindow = dynamic(() => import('@/components/Chat/ChatWindow').then((m) => m.ChatWindow), {
  ssr: false,
})

export type Channel = {
  kind: 'telegram' | 'viber' | 'phone' | 'instagram'
  href: string
  phone?: string
}

const META: Record<Channel['kind'], { label: string; icon: React.ReactNode; tint: string }> = {
  telegram: {
    label: 'Telegram',
    icon: <Send aria-hidden className="size-4" />,
    tint: 'bg-[#229ed9]',
  },
  viber: {
    label: 'Viber',
    icon: <MessageCircle aria-hidden className="size-4" />,
    tint: 'bg-[#7360f2]',
  },
  phone: {
    label: 'Подзвонити',
    icon: <Phone aria-hidden className="size-4" />,
    tint: 'bg-primary',
  },
  instagram: {
    label: 'Instagram',
    icon: <Instagram aria-hidden className="size-4" />,
    tint: 'bg-[#d62976]',
  },
}

const GAP = 12

export function FloatingContactClient({
  channels,
  label,
  chat,
}: {
  channels: Channel[]
  label: string
  chat: ChatConfig | null
}) {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const listId = useId()

  // How high to sit: above any visible bottom bar that reaches our corner; hidden under the cookie banner
  const { lift, cookieOpen, atEnd } = useFloatingLift(box, 'right', path)

  // Esc and a click outside close the list; opening moves focus to the first channel
  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLElement>('ul a, ul button')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        box.current?.querySelector<HTMLButtonElement>('button[aria-controls]')?.focus()
      }
    }
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', down)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', down)
    }
  }, [open])

  // Another page: the list folds (adjusted while rendering)
  const [shownOn, setShownOn] = useState(path)
  if (shownOn !== path) {
    setShownOn(path)
    setOpen(false)
  }

  const idle = useIdle()

  if (path.startsWith('/checkout') || cookieOpen) return null

  return (
    <>
      {chat && (idle || chatOpen) && (
        <ChatWindow
          config={chat}
          onClose={() => setChatOpen(false)}
          onUnread={setUnread}
          open={chatOpen}
        />
      )}
      <div
        data-floating-contact=""
        // Phones and tablets at the page end: step aside so the footer stays readable (its contacts are right there)
        className={cn(
          'fixed z-45 flex flex-col items-end gap-3 transition-[transform,opacity] duration-300 motion-reduce:transition-none',
          atEnd && !chatOpen && 'pointer-events-none opacity-0',
        )}
        ref={box}
        style={{
          right: 'max(16px, env(safe-area-inset-right, 0px))',
          bottom: `calc(max(16px, env(safe-area-inset-bottom, 0px)))`,
          // Our bottom edge sits 16px above the screen's; a bar reaching higher pushes us GAP above its top
          transform: `translateY(-${Math.max(0, lift - 16 + GAP)}px)`,
        }}
      >
        <ul
          aria-label={label}
          className={cn(
            'grid origin-bottom-right gap-2 transition-[opacity,transform] duration-200 motion-reduce:transition-none',
            open ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0',
          )}
          hidden={!open}
          id={listId}
        >
          {chat && (
            <li>
              <button
                className="flex w-full items-center justify-end gap-3 rounded-full bg-card py-1.5 pr-1.5 pl-4 text-sm font-medium text-heading shadow-[0_10px_30px_-12px_rgb(20_40_20/0.45)] ring-primary outline-none hover:bg-secondary focus-visible:ring-2"
                onClick={() => {
                  setOpen(false)
                  setChatOpen(true)
                }}
                type="button"
              >
                Написати в чат
                <span className="grid size-9 place-items-center rounded-full bg-primary text-white">
                  <MessagesSquare aria-hidden className="size-4" />
                </span>
              </button>
            </li>
          )}
          {channels.map((c) => (
            <li key={c.kind}>
              <a
                className="flex items-center justify-end gap-3 rounded-full bg-card py-1.5 pr-1.5 pl-4 text-sm font-medium text-heading shadow-[0_10px_30px_-12px_rgb(20_40_20/0.45)] ring-primary outline-none hover:bg-secondary focus-visible:ring-2"
                href={c.href}
                onClick={() => setOpen(false)}
                rel={c.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                target={c.href.startsWith('http') ? '_blank' : undefined}
              >
                <span className="grid text-right leading-tight">
                  {META[c.kind].label}
                  {c.phone && (
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                      {c.phone}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'grid size-9 place-items-center rounded-full text-white',
                    META[c.kind].tint,
                  )}
                >
                  {META[c.kind].icon}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <button
          aria-controls={listId}
          aria-expanded={open}
          aria-label={open ? 'Закрити' : label}
          className="relative grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_12px_32px_-10px_rgb(20_40_20/0.6)] transition-transform outline-none hover:scale-105 focus-visible:ring-4 focus-visible:ring-primary/40 motion-reduce:transition-none"
          onClick={() => {
            if (chatOpen) return setChatOpen(false)
            // With only the chat (no other channels) the button opens it straight away
            if (chat && !channels.length) return setChatOpen(true)
            setOpen((v) => !v)
          }}
          title={label}
          type="button"
        >
          {open || chatOpen ? (
            <X aria-hidden className="size-6" />
          ) : (
            <MessageCircle aria-hidden className="size-6" />
          )}
          {unread > 0 && !chatOpen && (
            <span
              aria-label={`Нових відповідей: ${unread}`}
              className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[11px] font-bold text-white"
            >
              {unread}
            </span>
          )}
        </button>
      </div>
    </>
  )
}
