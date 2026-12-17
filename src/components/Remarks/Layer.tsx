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
// Parts: layerKit (DOM helpers, useModalHost), useLayer (usePicker, useTucked), RemarkCard (Composer, RemarkCard).
'use client'

import { Check, Crosshair, MessageSquarePlus, X } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { deviceLine, OPEN_STATUSES, statusLabel, type RemarkDoc } from '@/lib/remarks'
import { cn } from '@/utilities/cn'

import { captureView } from './shot'

import { UI, useModalHost, toneOf, when, type Place, pinPoint, type Draft } from './layerKit'
import { Composer, RemarkCard } from './RemarkCard'
import { useKeepFocus, usePicker, useRemarkList, useTucked } from './useLayer'

/** `compactTab`: below 1024 px the tab is a slim translucent tab on the left edge, in the page's side margin (the admin
 * keeps controls on the right edge; a round corner button covered first-screen content on phones). */
export function RemarksLayer({
  compactTab = false,
  guest = false,
}: { compactTab?: boolean; guest?: boolean } = {}) {
  const tucked = useTucked(compactTab)
  const pathname = usePathname()
  const params = useSearchParams()
  const wanted = Number(params.get('remark')) || null
  const [open, setOpen] = useState(!!wanted)
  const [draft, setDraft] = useState<Draft | null>(null)
  const { list, setList, patch } = useRemarkList(pathname)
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

  const { picking, setPicking, hover, dragRect, dragged, onDown, onMove, onUp, onCancel } =
    usePicker(setDraft)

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

  const current = active ? list.find((r) => r.id === active) : undefined
  const host = useModalHost()
  useKeepFocus()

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
            // 14 px to see (inside the admin's 16 px gutter), a 32 × 56 px place to tap (::before, in the side margin); a light edge, lighter in the dark theme
            "fixed top-[58%] left-0 z-75 grid h-12 w-3.5 place-items-center rounded-r-[10px] border border-l-0 border-white/40 bg-[#1c2a1d]/75 text-white shadow-md transition-transform duration-200 before:absolute before:-inset-y-1 before:left-0 before:-right-4.5 before:content-[''] hover:bg-black lg:hidden [[data-theme=dark]_&]:bg-[#5b7a5d]/90",
            tucked && '-translate-x-full',
          )}
          onClick={() => setOpen(true)}
          type="button"
        >
          <MessageSquarePlus aria-hidden className="size-3" />
          {openCount ? (
            <span className="absolute -top-2 -right-2 grid min-w-4 place-items-center rounded-full bg-[#d4351c] px-1 text-[10px] leading-4 font-bold">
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
            onPointerCancel={onCancel}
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
