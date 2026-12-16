// The «Зауваження» layer's kit: where it lives over modals (useModalHost), status colours and dates, finding the
// element / window under a point and its CSS path, a pin's place on the page now, this page's remarks
// (GET /api/remarks), field labels. Uses lib/remarks.
'use client'

import { useEffect, useState } from 'react'

import {
  pinWindow,
  REMARK_STATUSES,
  type RemarkDoc,
  type RemarkPin,
  type RemarkStatus,
} from '@/lib/remarks'

export const UI = 'data-remarks-ui'

/** Where the layer lives: the topmost open modal <dialog> (everything outside it is inert), else <body>. */
export function useModalHost(): HTMLElement {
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
export const TONE: Record<string, string> = {
  red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-900',
  green: 'bg-emerald-100 text-emerald-800',
  grey: 'bg-neutral-200 text-neutral-700',
}
export const toneOf = (s: RemarkStatus) =>
  TONE[REMARK_STATUSES.find((x) => x.value === s)?.tone ?? 'red']
export const when = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

// A CSS path to the element: from the nearest stable id (React's generated ids skipped), else from <body>
export function cssPath(start: Element): string {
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
export function elementAt(x: number, y: number): Element | null {
  for (const el of document.elementsFromPoint(x, y)) if (!el.closest(`[${UI}]`)) return el
  return null
}

export type Place = { x: number; y: number; w?: number; h?: number }

// Where a pin stands now (page coordinates): on its element when it is still there and visible, else the saved point;
// an outlined area also gets its size (the pin sits on its top-left corner)
export function pinPoint(pin: RemarkPin | null | undefined): Place | null {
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
export const WINDOW = 'dialog[open], [role="dialog"]'
export function windowOf(el: Element | null): HTMLElement | null {
  return (el?.closest(WINDOW) as HTMLElement | null) ?? null
}
export function windowName(w: HTMLElement): string {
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
export function windowOpen(name: string): boolean {
  return [...document.querySelectorAll<HTMLElement>(WINDOW)].some(
    (w) => w.getClientRects().length > 0 && windowName(w) === name,
  )
}

// The smallest element (outside the layer) that holds the whole rectangle: from the one under its centre, upwards;
// an area drawn over an open window (even a bit past its edges) stays on that window, not the page under it
export function elementAround(r: {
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
export async function remarksOf(path: string): Promise<RemarkDoc[] | null> {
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

export type Draft = { pin: RemarkPin | null; left: number; top: number; label?: string }

// A form field has no text of its own: its <label>, the admin field's label, or its placeholder / name
export function fieldLabel(el: Element): string {
  if (!el.matches('input, textarea, select')) return ''
  const id = el.getAttribute('id')
  const own = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : el.closest('label')
  const field = el.closest('.field-type')?.querySelector('label, .field-label')
  // Without the required field's «*»
  const text = ((own ?? field) as HTMLElement | null)?.innerText.replace(/\s*\*\s*$/, '')
  return text || el.getAttribute('placeholder') || el.getAttribute('name') || ''
}
