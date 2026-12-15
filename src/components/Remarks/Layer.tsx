// «Зауваження» layer of the storefront (client, staff only — ./index decides): a tab on the right edge opens the
// panel of this page's remarks; «Позначити місце» turns the page into a picker (the element under the pointer is
// outlined): a click marks that element, a drag outlines any area (mouse or finger); then a note box opens there, «Надіслати» saves the text with the page, the place (lib/remarks
// RemarkPin: a CSS path + the click inside the element, the page point as a fallback), the screen and the device
// (POST /api/remarks, collections/Remarks). Numbered pins mark the open remarks on the page (fixed ones on request);
// a pin opens the remark: text, replies, a reply box and the status buttons (PATCH /api/remarks/:id). ?remark=<id>
// (the Telegram alert and the admin page link here) opens the panel with that remark shown. Used on the storefront
// (./index) and in the admin (./Admin, with compactTab). `guest`: a visitor on a demo with REMARKS_PUBLIC (./index) —
// may add remarks and read them, but sees no status buttons, reply box or admin link (those stay with the team).
// While a native modal <dialog> is open (the promo popup, the wheel, stories) the page outside it is inert, so the
// layer moves into that dialog (useModalHost) and comes back to <body> when it closes.
'use client'

import { Check, Crosshair, MessageSquarePlus, X } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  deviceLine,
  OPEN_STATUSES,
  pinWindow,
  REMARK_STATUSES,
  statusLabel,
  type RemarkDoc,
  type RemarkPin,
  type RemarkStatus,
} from '@/lib/remarks'
import { cn } from '@/utilities/cn'

import { captureView } from './shot'

const UI = 'data-remarks-ui'

/** Where the layer lives: the topmost open modal <dialog> (everything outside it is inert), else <body>. */
function useModalHost(): HTMLElement {
  const [host, setHost] = useState<HTMLElement>(() => document.body)
  useEffect(() => {
    const pick = () => {
      const modals = Array.from(document.querySelectorAll('dialog')).filter((d) =>
        d.matches(':modal'),
      )
      setHost(modals.at(-1) ?? document.body)
    }
    pick()
    // A dialog closed, opened or taken out of the page while open (a React popup unmounting) — once per frame
    let frame = 0
    const watch = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), pick()))
    })
    watch.observe(document.documentElement, {
      attributeFilter: ['open'],
      childList: true,
      subtree: true,
    })
    return () => (watch.disconnect(), cancelAnimationFrame(frame))
  }, [])
  return host
}
const TONE: Record<string, string> = {
  red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-900',
  green: 'bg-emerald-100 text-emerald-800',
  grey: 'bg-neutral-200 text-neutral-700',
}
const toneOf = (s: RemarkStatus) => TONE[REMARK_STATUSES.find((x) => x.value === s)?.tone ?? 'red']
const when = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

// A CSS path to the element: from the nearest stable id (React's generated ids skipped), else from <body>
function cssPath(start: Element): string {
  const parts: string[] = []
  let el: Element | null = start
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.id && !/[:«»]|^\d/.test(el.id)) {
      parts.unshift(`#${CSS.escape(el.id)}`)
      return parts.join(' > ')
    }
    const parent: Element | null = el.parentElement
    if (!parent) break
    const tag = el.tagName.toLowerCase()
    const same = Array.from(parent.children).filter((c) => c.tagName === el!.tagName)
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(el) + 1})` : tag)
    el = parent
  }
  return ['body', ...parts].join(' > ')
}

// The page element under a point, skipping the layer's own UI
function elementAt(x: number, y: number): Element | null {
  for (const el of document.elementsFromPoint(x, y)) if (!el.closest(`[${UI}]`)) return el
  return null
}

type Place = { x: number; y: number; w?: number; h?: number }

// Where a pin stands now (page coordinates): on its element when it is still there and visible, else the saved point;
// an outlined area also gets its size (the pin sits on its top-left corner)
function pinPoint(pin: RemarkPin | null | undefined): Place | null {
  if (!pin) return null
  // Left in a window that isn't open now: no frame over the page under it (the card says where to look)
  const win = pinWindow(pin)
  if (win && !windowOpen(win)) return null
  const area = pin.fw != null && pin.fh != null
  if (pin.selector) {
    let el: Element | null = null
    try {
      el = document.querySelector(pin.selector)
    } catch {
      el = null
    }
    const r = el?.getBoundingClientRect()
    if (r && r.width > 0 && r.height > 0) {
      const x = r.left + scrollX + (pin.fx ?? 0.5) * r.width
      const y = r.top + scrollY + (pin.fy ?? 0.5) * r.height
      return area ? { x, y, w: pin.fw! * r.width, h: pin.fh! * r.height } : { x, y }
    }
  }
  if (pin.x == null || pin.y == null) return null
  const x = (pin.x / 100) * document.documentElement.scrollWidth
  return area && pin.w && pin.h ? { x, y: pin.y, w: pin.w, h: pin.h } : { x, y: pin.y }
}

// The open window (cart drawer, popup, dialog) an element is in, and its name for the remark («Кошик»)
const WINDOW = 'dialog[open], [role="dialog"]'
function windowOf(el: Element | null): HTMLElement | null {
  return (el?.closest(WINDOW) as HTMLElement | null) ?? null
}
function windowName(w: HTMLElement): string {
  const by = w.getAttribute('aria-labelledby')
  const text =
    (by && document.getElementById(by)?.textContent) ||
    w.getAttribute('aria-label') ||
    w.querySelector('h1, h2, h3')?.textContent ||
    ''
  // «Кошик(2)» → «Кошик»: a count in the heading isn't part of the name
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*\(\d+\)$/, '')
    .slice(0, 60)
}

/** Is a window with this name open now */
function windowOpen(name: string): boolean {
  return [...document.querySelectorAll<HTMLElement>(WINDOW)].some(
    (w) => w.getClientRects().length > 0 && windowName(w) === name,
  )
}

// The smallest element (outside the layer) that holds the whole rectangle: from the one under its centre, upwards;
// an area drawn over an open window (even a bit past its edges) stays on that window, not the page under it
function elementAround(r: {
  left: number
  top: number
  right: number
  bottom: number
}): Element | null {
  let el = elementAt((r.left + r.right) / 2, (r.top + r.bottom) / 2)
  const win = windowOf(el)
  while (el && el !== document.body) {
    if (el === win) return win
    const b = el.getBoundingClientRect()
    if (
      b.left <= r.left + 1 &&
      b.top <= r.top + 1 &&
      b.right >= r.right - 1 &&
      b.bottom >= r.bottom - 1
    )
      return el
    el = el.parentElement
  }
  return document.body
}

// This page's remarks, oldest first (their numbers on the page)
async function remarksOf(path: string): Promise<RemarkDoc[] | null> {
  const q = new URLSearchParams({
    'where[path][equals]': path,
    limit: '200',
    depth: '0',
    sort: 'createdAt',
    'select[shot]': 'false', // the screenshots stay out of the list (the team opens them one by one)
  })
  const res = await fetch(`/api/remarks?${q}`, { credentials: 'include' }).catch(() => null)
  return res?.ok ? ((await res.json()) as { docs: RemarkDoc[] }).docs : null
}

type Draft = { pin: RemarkPin | null; left: number; top: number; label?: string }

// A form field has no text of its own: its <label>, the admin field's label, or its placeholder / name
function fieldLabel(el: Element): string {
  if (!el.matches('input, textarea, select')) return ''
  const id = el.getAttribute('id')
  const own = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : el.closest('label')
  const field = el.closest('.field-type')?.querySelector('label, .field-label')
  // Without the required field's «*»
  const text = ((own ?? field) as HTMLElement | null)?.innerText.replace(/\s*\*\s*$/, '')
  return text || el.getAttribute('placeholder') || el.getAttribute('name') || ''
}

/** `compactTab`: below 1024 px the tab is a round button in the bottom-left corner (the admin keeps controls on the right edge). */
export function RemarksLayer({
  compactTab = false,
  guest = false,
}: { compactTab?: boolean; guest?: boolean } = {}) {
  // The corner button slides away while the page scrolls down (it would sit over the content) and comes back on the
  // way up or at the end of the page
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    if (!compactTab) return
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const end = y + window.innerHeight >= document.documentElement.scrollHeight - 40
      if (Math.abs(y - last) > 8) setTucked(y > last && !end)
      if (end) setTucked(false)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [compactTab])
  const pathname = usePathname()
  const params = useSearchParams()
  const wanted = Number(params.get('remark')) || null
  const [open, setOpen] = useState(!!wanted)
  const [picking, setPicking] = useState(false)
  const [hover, setHover] = useState<DOMRect | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [list, setList] = useState<RemarkDoc[]>([])
  const [showDone, setShowDone] = useState(!!wanted)
  const [active, setActiveRaw] = useState<number | null>(wanted)
  const [points, setPoints] = useState<Record<number, Place>>({})
  const [note, setNote] = useState<string | null>(null)
  const scrolledTo = useRef<number | null>(null)

  // An opened remark takes the top of a phone screen: the «saved» note gives way
  const setActive = (id: number | null) => {
    setActiveRaw(id)
    if (id) setNote(null)
  }

  // This page's remarks (the layer is remounted per page, ./index); a link with ?remark=<id> opened the panel on that
  // remark with the closed ones shown too (the initial state above)
  useEffect(() => {
    let live = true
    remarksOf(pathname).then((docs) => live && docs && setList(docs))
    return () => {
      live = false
    }
  }, [pathname])

  const shown = useMemo(
    () => list.filter((r) => showDone || OPEN_STATUSES.includes(r.status) || r.id === active),
    [list, showDone, active],
  )
  const numberOf = useMemo(() => new Map(list.map((r, i) => [r.id, i + 1])), [list])
  const openCount = list.filter((r) => OPEN_STATUSES.includes(r.status)).length

  // Pins follow the layout (images loading, a resized window) while the panel is open
  useEffect(() => {
    if (!open) return
    const place = () =>
      setPoints(
        Object.fromEntries(shown.flatMap((r) => ((p) => (p ? [[r.id, p]] : []))(pinPoint(r.pin)))),
      )
    place()
    const t = window.setInterval(place, 1000)
    window.addEventListener('resize', place)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('resize', place)
    }
  }, [open, shown])

  // The remark asked for in the address: scroll its pin into view once
  useEffect(() => {
    if (!active || scrolledTo.current === active || !points[active]) return
    scrolledTo.current = active
    window.scrollTo({ top: Math.max(0, points[active].y - innerHeight / 3), behavior: 'smooth' })
  }, [active, points])

  // Picking a place: the element under the pointer is outlined; a click opens the note box there; Esc stops
  useEffect(() => {
    if (!picking) return
    const move = (e: PointerEvent) =>
      setHover(elementAt(e.clientX, e.clientY)?.getBoundingClientRect() ?? null)
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault() // an open <dialog> would close on the same press
      setPicking(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('keydown', key)
      setHover(null)
    }
  }, [picking])

  // A press on the picker sheet: a short move is a click on the element, a longer drag outlines an area
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const dragRect = drag && {
    left: Math.min(drag.x0, drag.x1),
    top: Math.min(drag.y0, drag.y1),
    right: Math.max(drag.x0, drag.x1),
    bottom: Math.max(drag.y0, drag.y1),
  }
  const dragged =
    !!dragRect && dragRect.right - dragRect.left + (dragRect.bottom - dragRect.top) > 12
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY })
  }
  const onMove = (e: React.PointerEvent) => {
    if (drag) setDrag({ ...drag, x1: e.clientX, y1: e.clientY })
  }
  const onUp = (e: React.PointerEvent) => {
    if (!drag || !dragRect) return
    setDrag(null)
    if (dragged) pickArea(dragRect)
    else pick(e)
  }

  const pickArea = (r: { left: number; top: number; right: number; bottom: number }) => {
    const w = r.right - r.left
    const h = r.bottom - r.top
    const pin: RemarkPin = {
      x: Math.round(((r.left + scrollX) / document.documentElement.scrollWidth) * 1000) / 10,
      y: Math.round(r.top + scrollY),
      w: Math.round(w),
      h: Math.round(h),
    }
    const el = elementAround(r)
    let label: string | undefined
    if (el) {
      const b = el.getBoundingClientRect()
      pin.selector = cssPath(el)
      const f = (n: number) => Math.round(n * 1000) / 1000
      pin.fx = f((r.left - b.left) / b.width)
      pin.fy = f((r.top - b.top) / b.height)
      pin.fw = f(w / b.width)
      pin.fh = f(h / b.height)
      if (el !== document.body)
        label = ((el as HTMLElement).innerText || el.getAttribute('aria-label') || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 80)
    }
    const win = windowOf(el)
    if (win) pin.win = windowName(win) || 'вікно'
    const inWin = win ? ` у вікні «${pin.win}»` : ''
    pin.elementText =
      el === win ? `Область${inWin}` : label ? `Область${inWin}: ${label}` : 'Область на сторінці'
    setPicking(false)
    setDraft({ pin, left: r.left, top: r.bottom, label: pin.elementText })
  }

  const pick = (e: React.PointerEvent) => {
    e.preventDefault()
    const el = elementAt(e.clientX, e.clientY)
    const pin: RemarkPin = {
      x: Math.round(((e.clientX + scrollX) / document.documentElement.scrollWidth) * 1000) / 10,
      y: Math.round(e.clientY + scrollY),
    }
    let label: string | undefined
    if (el) {
      const r = el.getBoundingClientRect()
      pin.selector = cssPath(el)
      pin.fx = r.width ? Math.round(((e.clientX - r.left) / r.width) * 1000) / 1000 : 0.5
      pin.fy = r.height ? Math.round(((e.clientY - r.top) / r.height) * 1000) / 1000 : 0.5
      label = (
        fieldLabel(el) ||
        (el as HTMLElement).innerText ||
        el.getAttribute('aria-label') ||
        el.getAttribute('alt') ||
        ''
      )
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 80)
      const win = windowOf(el)
      if (win) {
        pin.win = windowName(win) || 'вікно'
        label = `${label || 'Місце'} · у вікні «${pin.win}»`.slice(0, 120)
      }
      pin.elementText = label || undefined
    }
    setPicking(false)
    setDraft({ pin, left: e.clientX, top: e.clientY, label })
  }

  const send = async (text: string) => {
    if (!draft) return false
    const post = (shot: string | null) =>
      fetch('/api/remarks', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          path: pathname,
          url: location.href.replace(/([?&])remark=\d+&?/, '$1').replace(/[?&]$/, ''),
          pin: draft.pin,
          viewportWidth: innerWidth,
          viewportHeight: innerHeight,
          device: deviceLine(navigator.userAgent, innerWidth, innerHeight),
          shot,
        }),
      }).catch(() => null)
    const shot = await captureView(draft.pin)
    let res = await post(shot)
    // The text matters more than the picture: a refused screenshot → the remark without it
    if (shot && res && res.status === 400) res = await post(null)
    if (!res?.ok) return false
    const { doc } = (await res.json()) as { doc: RemarkDoc & { shot?: unknown } }
    delete doc.shot // the picture is opened by its own address
    setList((l) => [...l, doc])
    setDraft(null)
    setOpen(true)
    setNote('Зауваження збережено — команда його побачить.')
    window.setTimeout(() => setNote(null), 3500)
    return true
  }

  const patch = async (id: number, body: Partial<RemarkDoc>) => {
    const res = await fetch(`/api/remarks/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    if (!res?.ok) return false
    const { doc } = (await res.json()) as { doc: RemarkDoc }
    setList((l) => l.map((r) => (r.id === id ? doc : r)))
    return true
  }

  const current = active ? list.find((r) => r.id === active) : undefined
  const host = useModalHost()

  // Focus leaving an open modal for the layer (the note box, a reply): Radix's focus trap would take it back
  useEffect(() => {
    const keep = (e: FocusEvent) => {
      const to = e.relatedTarget as Element | null
      if (to?.closest?.(`[${UI}]`)) e.stopImmediatePropagation()
    }
    window.addEventListener('focusout', keep, true)
    return () => window.removeEventListener('focusout', keep, true)
  }, [])

  return createPortal(
    // Works over an open modal (the cart drawer, a dialog): Radix sets pointer-events:none on <body> and closes / pulls
    // focus back on any press or focus outside its window. The layer takes pointer events back, and its own presses
    // and focus don't reach Radix's document listeners (registered after React's, so stopImmediatePropagation in a
    // bubble handler here runs first); while a modal is open the picker hits only what is clickable — the window itself.
    <div
      {...{ [UI]: '' }}
      onFocus={(e) => e.nativeEvent.stopImmediatePropagation()}
      onKeyDown={(e) => {
        e.nativeEvent.stopImmediatePropagation()
        if (e.key === 'Escape') e.preventDefault() // not the <dialog> around the layer
      }}
      onPointerDown={(e) => e.nativeEvent.stopImmediatePropagation()}
      style={{ pointerEvents: 'auto' }}
    >
      {/* The tab on the right edge: always there for the team, with the count of open remarks of this page */}
      {!open && !picking && !draft && (
        <button
          className={cn(
            'fixed top-1/2 right-0 z-75 flex -translate-y-1/2 items-center gap-1.5 rounded-l-[10px] bg-[#1c2a1d] px-2 py-3 text-xs font-semibold text-white shadow-lg [writing-mode:vertical-rl] hover:bg-black',
            compactTab && 'max-lg:hidden',
          )}
          onClick={() => setOpen(true)}
          type="button"
        >
          <MessageSquarePlus aria-hidden className="size-4 rotate-90" />
          Зауваження{openCount ? ` · ${openCount}` : ''}
        </button>
      )}
      {compactTab && !open && !picking && !draft && (
        <button
          aria-label={`Зауваження${openCount ? ` (відкритих: ${openCount})` : ''}`}
          className={cn(
            'fixed bottom-3 left-3 z-75 grid size-11 place-items-center rounded-full bg-[#1c2a1d] text-white shadow-lg transition-transform duration-200 hover:bg-black lg:hidden',
            tucked && 'translate-y-[calc(100%+1rem)]',
          )}
          onClick={() => setOpen(true)}
          type="button"
        >
          <MessageSquarePlus aria-hidden className="size-5" />
          {openCount ? (
            <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-[#d4351c] px-1 text-[11px] leading-5 font-bold">
              {openCount}
            </span>
          ) : null}
        </button>
      )}

      {/* Outlined areas of this page (the pin sits on the corner) */}
      {open &&
        shown.map((r) => {
          const p = points[r.id]
          return p?.w && p.h ? (
            <div
              aria-hidden
              className={cn(
                'pointer-events-none absolute z-69 rounded-[4px] border-2',
                OPEN_STATUSES.includes(r.status) ? 'border-[#d4351c]' : 'border-neutral-500',
                active === r.id ? 'bg-[#d4351c]/10' : 'border-dashed',
              )}
              key={`area-${r.id}`}
              style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
            />
          ) : null
        })}
      {/* Pins of this page */}
      {open &&
        shown.map((r) =>
          points[r.id] ? (
            <button
              aria-label={`Зауваження ${numberOf.get(r.id)}: ${r.text.slice(0, 60)}`}
              className={cn(
                'absolute z-70 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-[0_2px_8px_rgb(0_0_0/0.35)] transition-transform',
                OPEN_STATUSES.includes(r.status) ? 'bg-[#d4351c]' : 'bg-neutral-500',
                active === r.id && 'scale-125 ring-4 ring-[#d4351c]/30',
              )}
              key={r.id}
              onClick={() => setActive(active === r.id ? null : r.id)}
              style={{ left: points[r.id].x, top: points[r.id].y }}
              type="button"
            >
              {numberOf.get(r.id)}
            </button>
          ) : null,
        )}

      {/* The picker: a transparent sheet over the page, the element under the pointer outlined */}
      {picking && (
        <>
          <div
            aria-hidden
            className="fixed inset-0 z-90 cursor-crosshair touch-none"
            onPointerCancel={() => setDrag(null)}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
          />
          {dragged && dragRect && (
            <div
              aria-hidden
              className="pointer-events-none fixed z-91 rounded-[4px] border-2 border-dashed border-[#d4351c] bg-[#d4351c]/10"
              style={{
                left: dragRect.left,
                top: dragRect.top,
                width: dragRect.right - dragRect.left,
                height: dragRect.bottom - dragRect.top,
              }}
            />
          )}
          {hover && !dragged && (
            <div
              aria-hidden
              className="pointer-events-none fixed z-91 rounded-[4px] border-2 border-[#d4351c] bg-[#d4351c]/10"
              style={{
                left: hover.left - 2,
                top: hover.top - 2,
                width: hover.width + 4,
                height: hover.height + 4,
              }}
            />
          )}
          <div className="fixed inset-x-0 top-3 z-92 flex justify-center px-3">
            <p className="flex items-center gap-3 rounded-full bg-[#1c2a1d] py-2 pr-2 pl-4 text-sm text-white shadow-lg">
              <Crosshair aria-hidden className="size-4 shrink-0" />
              Натисніть на елемент або обведіть область
              <button
                className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25"
                onClick={() => setPicking(false)}
                type="button"
              >
                Скасувати
              </button>
            </p>
          </div>
        </>
      )}

      {draft && <Composer draft={draft} onCancel={() => setDraft(null)} onSend={send} />}

      {/* The panel: this page's remarks; a bottom sheet on phones */}
      {open && !picking && !draft && (
        <aside
          aria-label="Зауваження до сторінки"
          className="fixed inset-x-2 bottom-2 z-75 flex max-h-[62vh] flex-col overflow-hidden rounded-[14px] border border-neutral-200 bg-white text-[#1c2a1d] shadow-[0_12px_40px_rgb(0_0_0/0.22)] sm:inset-x-auto sm:top-1/2 sm:right-3 sm:bottom-auto sm:max-h-[78vh] sm:w-[340px] sm:-translate-y-1/2"
        >
          <header className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
            <h2 className="text-sm font-semibold">Зауваження до сторінки</h2>
            <button
              aria-label="Закрити"
              className="grid size-8 place-items-center rounded-full hover:bg-neutral-100"
              onClick={() => setOpen(false)}
              type="button"
            >
              <X className="size-4" />
            </button>
          </header>
          <div className="flex flex-col gap-2 border-b border-neutral-200 px-4 py-3">
            <button
              className="flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#d4351c] text-sm font-semibold text-white hover:bg-[#b52d17]"
              onClick={() => {
                setActive(null)
                setPicking(true)
              }}
              type="button"
            >
              <Crosshair aria-hidden className="size-4" />
              Позначити місце
            </button>
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                className="text-neutral-600 underline underline-offset-2 hover:text-black"
                onClick={() => setDraft({ pin: null, left: innerWidth / 2, top: innerHeight / 2 })}
                type="button"
              >
                Про всю сторінку
              </button>
              <label className="flex cursor-pointer items-center gap-1.5 text-neutral-600">
                <input
                  checked={showDone}
                  className="accent-[#1c2a1d]"
                  onChange={(e) => setShowDone(e.target.checked)}
                  type="checkbox"
                />
                Показати закриті
              </label>
            </div>
          </div>
          <ol className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            {!shown.length && (
              <li className="px-2 py-6 text-center text-sm text-neutral-500">
                Тут поки немає відкритих зауважень.
              </li>
            )}
            {shown.map((r) => (
              <li key={r.id}>
                <button
                  className={cn(
                    'flex w-full gap-2.5 rounded-[10px] px-2 py-2 text-left hover:bg-neutral-100',
                    active === r.id && 'bg-neutral-100',
                  )}
                  onClick={() => {
                    setActive(r.id)
                    scrolledTo.current = null
                  }}
                  type="button"
                >
                  <span
                    className={cn(
                      'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white',
                      OPEN_STATUSES.includes(r.status) ? 'bg-[#d4351c]' : 'bg-neutral-500',
                    )}
                  >
                    {numberOf.get(r.id)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-3 text-sm leading-snug">{r.text}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-500">
                      <span
                        className={cn('rounded-full px-1.5 py-px font-semibold', toneOf(r.status))}
                      >
                        {statusLabel(r.status)}
                      </span>
                      {r.authorName} · {when(r.createdAt)}
                      {!r.pin && <span>· уся сторінка</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {!guest && (
            <footer className="border-t border-neutral-200 px-4 py-2.5 text-xs">
              {/* The admin is another app: a full page load, not client navigation */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                className="font-semibold text-[#1c2a1d] underline underline-offset-2"
                href="/admin/remarks"
              >
                Усі зауваження в адмінці
              </a>
            </footer>
          )}
        </aside>
      )}

      {/* The chosen remark: full text, replies, status */}
      {open && current && !picking && !draft && (
        <RemarkCard
          doc={current}
          key={current.id}
          guest={guest}
          n={numberOf.get(current.id)}
          onClose={() => setActive(null)}
          onPatch={patch}
        />
      )}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-96 flex justify-center px-3"
      >
        {note && (
          <p className="flex items-center gap-2 rounded-full bg-[#1c2a1d] px-4 py-2 text-sm text-white shadow-lg">
            <Check aria-hidden className="size-4" />
            {note}
          </p>
        )}
      </div>
    </div>,
    host,
  )
}

// The note box beside the chosen place (kept inside the window)
function Composer({
  draft,
  onCancel,
  onSend,
}: {
  draft: Draft
  onCancel: () => void
  onSend: (text: string) => Promise<boolean>
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const width = Math.min(340, innerWidth - 16)
  const left = Math.min(Math.max(8, draft.left - width / 2), innerWidth - width - 8)
  const below = draft.top + 24 + 230 < innerHeight
  const top = draft.pin
    ? below
      ? draft.top + 20
      : Math.max(8, draft.top - 250)
    : Math.max(8, innerHeight / 2 - 120)
  const submit = async () => {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    if (!(await onSend(text.trim()))) setError('Не вдалося зберегти. Спробуйте ще раз.')
    setBusy(false)
  }
  return (
    <>
      {draft.pin && (
        <span
          aria-hidden
          className="fixed z-94 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d4351c] shadow-[0_2px_8px_rgb(0_0_0/0.35)]"
          style={{ left: draft.left, top: draft.top }}
        />
      )}
      <div
        aria-label="Нове зауваження"
        className="fixed z-95 flex flex-col gap-2 rounded-[14px] border border-neutral-200 bg-white p-3 text-[#1c2a1d] shadow-[0_12px_40px_rgb(0_0_0/0.25)]"
        role="dialog"
        style={{ left, top, width }}
      >
        <p className="truncate text-xs text-neutral-500">
          {draft.pin
            ? draft.label
              ? `Місце: «${draft.label}»`
              : 'Місце позначено'
            : 'Про всю сторінку'}
        </p>
        <textarea
          aria-label="Що не так або що змінити"
          autoFocus
          className="h-24 resize-none rounded-[10px] border border-neutral-300 px-3 py-2 text-base outline-none focus:border-[#1c2a1d] sm:text-sm"
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onCancel()
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit()
          }}
          placeholder="Що не так або що змінити?"
          value={text}
        />
        {error && <p className="text-xs text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            className="h-9 rounded-[10px] px-3 text-sm text-neutral-600 hover:bg-neutral-100"
            onClick={onCancel}
            type="button"
          >
            Скасувати
          </button>
          <button
            className="h-9 rounded-[10px] bg-[#1c2a1d] px-4 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
            disabled={busy || !text.trim()}
            onClick={submit}
            type="button"
          >
            Надіслати
          </button>
        </div>
      </div>
    </>
  )
}

// One remark opened from its pin or the list: the text, where and on what, replies, a reply box and the status
function RemarkCard({
  guest,
  doc,
  n,
  onClose,
  onPatch,
}: {
  doc: RemarkDoc
  n?: number
  onClose: () => void
  onPatch: (id: number, body: Partial<RemarkDoc>) => Promise<boolean>
  guest?: boolean
}) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  // Left in a window that is closed now: say which one to open (checked again every second, like the pins)
  const win = pinWindow(doc.pin)
  const [winOpen, setWinOpen] = useState(true)
  useEffect(() => {
    if (!win) return
    const check = () => setWinOpen(windowOpen(win))
    check()
    const t = window.setInterval(check, 1000)
    return () => window.clearInterval(t)
  }, [win])
  const run = async (body: Partial<RemarkDoc>) => {
    setBusy(true)
    const ok = await onPatch(doc.id, body)
    setBusy(false)
    return ok
  }
  return (
    <div
      aria-label={`Зауваження ${n ?? ''}`}
      className="fixed inset-x-2 top-2 z-76 flex max-h-[46vh] flex-col gap-3 overflow-y-auto rounded-[14px] border border-neutral-200 bg-white p-4 text-[#1c2a1d] shadow-[0_12px_40px_rgb(0_0_0/0.22)] sm:inset-x-auto sm:top-auto sm:right-[360px] sm:bottom-6 sm:max-h-[70vh] sm:w-[340px]"
      role="dialog"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-neutral-500">
          №{n} · {doc.authorName} · {when(doc.createdAt)}
          <br />
          {doc.device}
        </p>
        <button
          aria-label="Закрити зауваження"
          className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-neutral-100"
          onClick={onClose}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>
      <p className="text-sm leading-relaxed whitespace-pre-line">{doc.text}</p>
      {doc.pin?.elementText && (
        <p className="truncate text-xs text-neutral-500">Місце: «{doc.pin.elementText}»</p>
      )}
      {win && !winOpen && (
        <p className="rounded-[10px] bg-amber-50 px-3 py-2 text-xs leading-snug text-amber-900">
          Позначено у вікні «{win}». Відкрийте це вікно на сторінці — рамка з’явиться в ньому.
          {doc.hasShot ? ' Або подивіться знімок нижче.' : ''}
        </p>
      )}
      {!doc.hasShot && !guest && doc.pin && (
        <p className="rounded-[10px] bg-neutral-100 px-3 py-2 text-xs leading-snug text-neutral-600">
          Знімка екрана немає: зауваження залишене до 12 грудня, коли знімків ще не було. Якщо місце
          позначали у відкритому вікні (кошик, спливаюче вікно), рамка на сторінці може стояти не
          там — орієнтуйтеся на текст.
        </p>
      )}
      {doc.hasShot && !guest && (
        <a
          className="block shrink-0 overflow-hidden rounded-[10px] border border-neutral-200"
          href={`/api/remarks/${doc.id}/shot`}
          rel="noopener"
          target="_blank"
          title="Відкрити знімок повністю"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a private team-only picture, not for the optimizer */}
          <img
            alt="Знімок екрана, яким його бачив автор"
            className="block w-full"
            loading="lazy"
            src={`/api/remarks/${doc.id}/shot`}
          />
        </a>
      )}
      {guest ? (
        <p className="text-xs">
          <span className={cn('rounded-full px-2.5 py-1 font-semibold', toneOf(doc.status))}>
            {statusLabel(doc.status)}
          </span>
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Стан">
          {REMARK_STATUSES.map((s) => (
            <button
              aria-pressed={doc.status === s.value}
              className={cn(
                'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                doc.status === s.value
                  ? cn(toneOf(s.value), 'border-transparent')
                  : 'border-neutral-300 text-neutral-600 hover:border-neutral-500',
              )}
              disabled={busy}
              key={s.value}
              onClick={() => doc.status !== s.value && run({ status: s.value })}
              type="button"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {!!doc.replies?.length && (
        <ul className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
          {doc.replies.map((r, i) => (
            <li className="text-sm" key={r.id ?? i}>
              <span className="text-xs text-neutral-500">
                {r.authorName} · {when(r.at)}
              </span>
              <p className="leading-snug whitespace-pre-line">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
      {!guest && (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!reply.trim()) return
            if (await run({ replies: [...(doc.replies ?? []), { text: reply.trim() }] }))
              setReply('')
          }}
        >
          <input
            aria-label="Відповідь"
            className="h-9 min-w-0 flex-1 rounded-[10px] border border-neutral-300 px-3 text-base outline-none focus:border-[#1c2a1d] sm:text-sm"
            onChange={(e) => setReply(e.target.value)}
            placeholder="Відповісти…"
            value={reply}
          />
          <button
            className="h-9 rounded-[10px] bg-[#1c2a1d] px-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy || !reply.trim()}
            type="submit"
          >
            Надіслати
          </button>
        </form>
      )}
    </div>
  )
}
