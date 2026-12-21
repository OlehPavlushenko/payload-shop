// The site chat's state and its talk with /next/chat (./ChatWindow draws it): the thread this browser keeps
// (localStorage `bh-chat`: id + token, so a reload continues it), the start form, polling (every 4 s while open and
// the tab is visible, 1.5 s while «AI-помічник пише…», 20 s while closed — for the unread badge; a read thread is
// marked read), «Почати чат» (with the page, the cart, the time the form was open and the Turnstile token), sending
// and «Корисно?» 👍 / 👎 on an AI answer. Uses the ecommerce plugin's useCart, lib/chatHours workingNow and
// utilities/useBrowser.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { workingNow } from '@/lib/chatHours'
import type { Product } from '@/payload-types'
import { useStored, writeStored } from '@/utilities/useBrowser'

import type { ChatConfig } from './ChatWindow'

export type Msg = {
  id?: string | null
  from: 'buyer' | 'manager' | 'system'
  text: string
  at: string
  by?: string | null
  rating?: 'up' | 'down' | null
}
export type Thread = { id: string; status: 'open' | 'closed'; messages: Msg[] }
export type Saved = { id: string; token: string }

const KEY = 'bh-chat'
const parseSaved = (raw: string | null): Saved | null => {
  try {
    const v = JSON.parse(raw || 'null')
    return v?.id && v?.token ? v : null
  } catch {
    return null
  }
}
// Blocked storage: utilities/useBrowser keeps it in memory, so the chat lasts for this page
const save = (v: Saved | null) => writeStored(KEY, v ? JSON.stringify(v) : null)

export const AI_NAME = 'AI-помічник'

/** A phone (10+ digits) or an e-mail. */
export const contactOk = (s: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim()) ||
  /^(\+?38)?0\d{9}$/.test(s.replace(/[\s()-]/g, ''))
/** «Телефон або email» decides by the first character: + or a digit = a phone (letters dropped while typing). */

export function useChat({
  open,
  onClose,
  onUnread,
  config,
}: {
  open: boolean
  onClose: () => void
  onUnread: (n: number) => void
  config: ChatConfig
}) {
  const path = usePathname()
  const { cart } = useCart()
  // The thread this browser keeps (none on the server and during hydration)
  const savedRaw = useStored(KEY)
  const saved = useMemo(() => parseSaved(savedRaw), [savedRaw])
  const [thread, setThread] = useState<Thread | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const [form, setForm] = useState({ name: '', contact: '', text: '', website: '' })
  const [touched, setTouched] = useState(false)
  // The contact field checks itself once left with something typed (the others wait for «Почати чат»)
  const [contactLeft, setContactLeft] = useState(false)
  const [turnstile, setTurnstile] = useState('')
  const shownAt = useRef(0)
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const working = workingNow(config)
  // «AI-помічник пише…» after the buyer's message, until an answer comes (or 30 s)
  const [aiWait, setAiWait] = useState(false)
  const waitForAI = useCallback(
    (th: Thread) => {
      if (!config.ai || th.messages.some((m) => m.from === 'manager' && m.by !== AI_NAME)) return
      setAiWait(true)
      window.setTimeout(() => setAiWait(false), 30_000)
    },
    [config.ai],
  )
  const lastFrom = thread?.messages[thread.messages.length - 1]?.from
  const typing = aiWait && lastFrom === 'buyer'

  useEffect(() => {
    if (open && !saved && !shownAt.current) shownAt.current = Date.now()
  }, [open, saved])

  // Read the thread (also brings managers' Telegram replies in); the state is set in the answer's callbacks
  const poll = useCallback((): Promise<void> => {
    if (!saved) return Promise.resolve()
    type Answer = { ok?: boolean; thread?: Thread; unread?: number } | null
    return fetch(`/next/chat?id=${saved.id}&token=${encodeURIComponent(saved.token)}`, {
      cache: 'no-store',
    })
      .then(async (r): Promise<Answer | 'gone'> =>
        r.status === 404 ? 'gone' : ((await r.json().catch(() => null)) as Answer),
      )
      .then((d) => {
        if (d === 'gone') {
          save(null)
          setThread(null)
          return
        }
        if (d?.ok && d.thread) {
          setThread(d.thread)
          onUnread(open ? 0 : (d.unread ?? 0))
          if (open && (d.unread ?? 0) > 0)
            void fetch('/next/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'read', id: saved.id, token: saved.token }),
            })
        }
      })
      .catch(() => {})
  }, [saved, open, onUnread])

  useEffect(() => {
    if (!saved) return
    void poll()
    const every = typing ? 1500 : open ? 4000 : 20000
    const t = window.setInterval(() => document.visibilityState === 'visible' && void poll(), every)
    return () => window.clearInterval(t)
  }, [saved, open, poll, typing])

  // New messages: keep the end in view
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [thread?.messages.length, open])

  // Esc closes; the first field gets the focus
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>('input:not([tabindex="-1"]), textarea')?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open, onClose, saved])

  useEffect(() => {
    window.bhTurnstile = (token: string) => setTurnstile(token)
    return () => {
      delete window.bhTurnstile
    }
  }, [])

  const cartLine = () =>
    (cart?.items ?? [])
      .map((i) =>
        i.product && typeof i.product === 'object'
          ? `${(i.product as Product).title} × ${i.quantity}`
          : '',
      )
      .filter(Boolean)
      .join(', ')

  async function start(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (form.name.trim().length < 2 || !contactOk(form.contact) || form.text.trim().length < 2)
      return
    setBusy(true)
    setError('')
    const r = await fetch('/next/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'start',
        ...form,
        elapsed: Date.now() - shownAt.current,
        page: path,
        cart: cartLine(),
        turnstile,
      }),
    }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as {
      ok?: boolean
      token?: string
      thread?: Thread
      message?: string
    } | null
    setBusy(false)
    if (!d?.ok || !d.thread || !d.token)
      return setError(d?.message || 'Не вдалося надіслати. Спробуйте ще раз.')
    const s = { id: d.thread.id, token: d.token }
    setThread(d.thread)
    waitForAI(d.thread)
    save(s)
  }

  async function send() {
    const t = text.trim()
    if (!t || !saved || busy) return
    setBusy(true)
    setError('')
    const r = await fetch('/next/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', id: saved.id, token: saved.token, text: t }),
    }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as {
      ok?: boolean
      thread?: Thread
      message?: string
    } | null
    setBusy(false)
    if (!d?.ok || !d.thread) return setError(d?.message || 'Не вдалося надіслати.')
    setText('')
    setThread(d.thread)
    waitForAI(d.thread)
  }

  async function rate(msg: string, rating: 'up' | 'down') {
    if (!saved) return
    // Shown at once; the thread from the answer confirms it
    setThread((th) =>
      th ? { ...th, messages: th.messages.map((m) => (m.id === msg ? { ...m, rating } : m)) } : th,
    )
    const r = await fetch('/next/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rate', id: saved.id, token: saved.token, msg, rating }),
    }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as { ok?: boolean; thread?: Thread } | null
    if (d?.ok && d.thread) setThread(d.thread)
  }

  return {
    busy,
    contactLeft,
    error,
    form,
    list,
    panel,
    rate,
    saved,
    send,
    setContactLeft,
    setForm,
    setText,
    start,
    text,
    thread,
    touched,
    typing,
    working,
  }
}
