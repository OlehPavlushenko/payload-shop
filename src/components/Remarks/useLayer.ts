// Hooks of the «Зауваження» layer: usePicker — choosing a place on the page (the element under the pointer is
// outlined; a click marks the element, a drag outlines an area; Esc stops) and building its RemarkPin; useTucked —
// the phone's corner button slides away while the page scrolls down; useRemarkList — this page's remarks and their
// changes (PATCH /api/remarks/:id); useKeepFocus — Radix's focus trap doesn't pull focus back from the layer. Uses ./layerKit DOM helpers.
'use client'

import React, { useEffect, useState } from 'react'

import type { RemarkDoc, RemarkPin } from '@/lib/remarks'

import {
  remarksOf,
  UI,
  cssPath,
  elementAt,
  windowOf,
  windowName,
  elementAround,
  type Draft,
  fieldLabel,
} from './layerKit'

export function useTucked(compactTab: boolean) {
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
  return tucked
}

export function usePicker(setDraft: (d: Draft) => void) {
  const [picking, setPicking] = useState(false)
  const [hover, setHover] = useState<DOMRect | null>(null)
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

  const onCancel = () => setDrag(null)
  return { picking, setPicking, hover, drag, dragRect, dragged, onDown, onMove, onUp, onCancel }
}

export function useRemarkList(pathname: string) {
  const [list, setList] = useState<RemarkDoc[]>([])
  // This page's remarks (the layer is remounted per page, ./index); a link with ?remark=<id> opened the panel on that
  // remark with the closed ones shown too (the initial state above)
  useEffect(() => {
    let live = true
    remarksOf(pathname).then((docs) => live && docs && setList(docs))
    return () => {
      live = false
    }
  }, [pathname])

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
  return { list, setList, patch }
}

export function useKeepFocus() {
  // Focus leaving an open modal for the layer (the note box, a reply): Radix's focus trap would take it back
  useEffect(() => {
    const keep = (e: FocusEvent) => {
      const to = e.relatedTarget as Element | null
      if (to?.closest?.(`[${UI}]`)) e.stopImmediatePropagation()
    }
    window.addEventListener('focusout', keep, true)
    return () => window.removeEventListener('focusout', keep, true)
  }, [])
}
