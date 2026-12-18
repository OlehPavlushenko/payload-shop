'use client'
// «Статус» on top of the product form's sidebar (a UI field, no data): where the product is — «На сайті», «Чернетка —
// покупці не бачать», «На сайті · є неопубліковані зміни» — with the autosave line, a visible «Сховати з сайту»
// (POST /api/products/bulk { action: 'draft' }, the list's own route; the page reloads with the new state and says
// «Товар сховано з сайту») and
// «Готовність»: what publishing needs (photo, price or variants, a category, brand or «Підбірка» — packaging lives in a
// «Підбірка» only; the same rules as readyToPublish in lib/productHooks.server) and what is worth adding (description), each a link that
// scrolls to its field and focuses it. Up to 1024 px the sidebar comes after the whole form, so there the whole card
// (state, checklist, button) moves on top of the form (a portal); a draft has no button of its own (the note points to «Опублікувати» on top). Read-only staff see the
// state without the buttons. «Перегляд поруч із формою»
// (Payload's live preview) is remembered per collection and squeezed every next product: it starts closed here.
// The checklist and the jumps: ./readiness. Client component: @payloadcms/ui useDocumentInfo / toast; ./index.scss.
import { toast, useDocumentInfo, useLivePreviewContext, usePreferences } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { api } from '@/utilities/api'

import { soleToast } from '../ui/soleToast'
import { useLeaveQuietly } from '../ui/useLeaveQuietly'

import { ADD_WORD, goTo, useReadiness } from './readiness'
import './index.scss'

const NARROW = '(max-width: 1024px)'
const onNarrow = (cb: () => void) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/** sessionStorage key: «Сховати з сайту» reloads the page, the reloaded form says it worked */
const HIDDEN_NOTE = 'product-hidden'

export function ProductStatus() {
  const { id, hasPublishedDoc, unpublishedVersionCount, docPermissions, preferencesKey } =
    useDocumentInfo()
  const checks = useReadiness()
  const [busy, setBusy] = useState(false)
  const [top, setTop] = useState<HTMLElement | null>(null)
  const { isLivePreviewing, setIsLivePreviewing } = useLivePreviewContext()

  const { getPreference, setPreference } = usePreferences()

  // A product always opens on «Основне» (the price on the first screen): Payload remembers the last tab per document,
  // so leaving the form puts the remembered tab back to the first one (switching tabs while here works as before)
  useEffect(() => {
    if (!preferencesKey) return
    const reset = async () => {
      const prefs = (await getPreference(preferencesKey)) as {
        fields?: Record<string, { tabIndex?: number }>
      } | null
      if (!prefs?.fields) return
      const fields = { ...prefs.fields }
      let changed = false
      for (const [k, v] of Object.entries(fields))
        if (v?.tabIndex) {
          fields[k] = { ...v, tabIndex: 0 }
          changed = true
        }
      if (changed) void setPreference(preferencesKey, { ...prefs, fields })
    }
    const onHide = () => void reset()
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      void reset()
    }
  }, [preferencesKey, getPreference, setPreference])

  // The side preview opens on the eye button for this product only, never by itself from the last one: leaving the
  // product puts the saved view back to the plain form (so the next one renders without the preview — no jump), and
  // opening one with a preview left over from a closed tab closes it
  useEffect(() => {
    if (isLivePreviewing) setIsLivePreviewing(false)
    return () => void setPreference('collection-products', { editViewType: 'default' }, true)
    // only on opening / leaving the product
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // a deleted product opens read-only under /trash/:id: «Видалено», no edit controls until it is restored
  const trashed = (usePathname() ?? '').includes('/trash/')
  const canEdit = !!docPermissions?.update && !trashed

  // A scrolling tab row (phone): the active tab is kept in view clear of the 40 px fade — when Payload reopens the
  // last tab (it marks it after its own layout, so the class change is watched) and when another one is tapped
  useEffect(() => {
    const FADE = 40
    const reveal = () => {
      const tab = document.querySelector<HTMLElement>('.tabs-field__tab-button--active')
      const wrap = tab?.closest<HTMLElement>('.tabs-field__tabs-wrap')
      if (!tab || !wrap || wrap.scrollWidth <= wrap.clientWidth) return
      const t = tab.getBoundingClientRect()
      const w = wrap.getBoundingClientRect()
      if (t.right > w.right - FADE) wrap.scrollLeft += t.right - (w.right - FADE)
      else if (t.left < w.left) wrap.scrollLeft -= w.left - t.left
    }
    const watch = new MutationObserver((records) => {
      if (records.some((r) => (r.target as Element).classList?.contains('tabs-field__tab-button')))
        reveal()
    })
    watch.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true })
    const timers = [0, 150, 500].map((ms) => window.setTimeout(reveal, ms))
    return () => {
      watch.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  // After «Сховати з сайту» (the page reloaded): say it, once
  useEffect(() => {
    if (!id || sessionStorage.getItem(HIDDEN_NOTE) !== String(id)) return
    // after Payload's toaster has mounted (a toast sent during the first render is lost); the note is cleared
    // when shown, so a re-run effect (React dev) still shows it once
    const t = window.setTimeout(() => {
      sessionStorage.removeItem(HIDDEN_NOTE)
      soleToast('Товар сховано з сайту — покупці його не бачать.')
    }, 600)
    return () => window.clearTimeout(t)
  }, [id])

  // The product form: Payload's line «Статус · Востаннє змінено · Створено» over the form repeats this card (and takes
  // 3–4 lines on a phone) — hidden by ./index.scss under this class
  useEffect(() => {
    document.documentElement.classList.add('product-form')
    return () => document.documentElement.classList.remove('product-form')
  }, [])

  // Read-only staff: CSS hides the edit-only controls Payload still draws (the address lock)
  useEffect(() => {
    document.documentElement.classList.toggle('product-readonly', !canEdit)
    return () => document.documentElement.classList.remove('product-readonly')
  }, [canEdit])

  // The phone's short state line: a slot on top of the form's main column
  useEffect(() => {
    const main = document.querySelector('.document-fields__main')
    if (!main) return
    const slot = document.createElement('div')
    slot.className = 'product-status-top-slot'
    main.prepend(slot)
    const frame = requestAnimationFrame(() => setTop(slot))
    return () => {
      cancelAnimationFrame(frame)
      slot.remove()
    }
  }, [])

  const live = !!hasPublishedDoc
  const pending = live && (unpublishedVersionCount ?? 0) > 0
  // A draft that was on the site before (a published version exists) is «Сховано», not a new «Чернетка»
  const [wasLive, setWasLive] = useState(false)
  useEffect(() => {
    if (!id || live) return
    const stop = new AbortController()
    api<{ totalDocs?: number }>(
      `/api/products/versions?where[parent][equals]=${id}&where[version._status][equals]=published&limit=1&depth=0`,
      undefined,
      { signal: stop.signal, cache: 'no-store' },
    )
      .then((d) => setWasLive((d.totalDocs ?? 0) > 0))
      .catch(() => {})
    return () => stop.abort()
  }, [id, live])

  const state = trashed
    ? { tone: 'draft', label: 'Видалено — відновіть, щоб змінювати' }
    : !live
      ? {
          tone: 'draft',
          label: wasLive ? 'Сховано з сайту — покупці не бачать' : 'Чернетка — покупці не бачать',
        }
      : pending
        ? { tone: 'pending', label: 'На сайті · є неопубліковані зміни' }
        : { tone: 'live', label: 'На сайті' }

  const reload = useLeaveQuietly()
  const missing = checks.filter((c) => c.need && !c.ok).length
  const narrow = useSyncExternalStore(
    onNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  )

  const hide = async () => {
    if (!id || busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id], action: 'draft' }),
      })
      const data = (await res.json().catch(() => null)) as { done?: number } | null
      if (!res.ok || !data?.done) throw new Error()
      sessionStorage.setItem(HIDDEN_NOTE, String(id))
      reload()
    } catch {
      toast.error('Не вдалося сховати товар. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  if (!id) return null
  const dot = <span aria-hidden className="product-status__dot" />
  const card = (
    <section aria-label="Статус товару" className="product-status" id="product-status">
      <div className={`product-status__state is-${state.tone}`}>
        {dot}
        <b>{state.label}</b>
      </div>
      <p className="product-status__note">
        {canEdit ? (
          live ? (
            'Зміни зберігаються самі. Покупці побачать їх після «Опублікувати зміни».'
          ) : (
            // one publish button for a draft: «Опублікувати» on top (no second one here)
            `Зміни зберігаються самі. ${wasLive ? 'Щоб повернути товар на сайт' : 'Щоб товар з’явився на сайті'} — «Опублікувати» вгорі.`
          )
        ) : (
          <>
            {trashed ? (
              'Товар видалено: щоб змінювати, натисніть «Відновити» вгорі.'
            ) : (
              <>
                Тут лише перегляд — товари змінює <span className="nowrap">контент-менеджер</span>.
              </>
            )}
          </>
        )}
      </p>

      <div className="product-status__ready">
        <h4>
          Готовність
          <span>
            {missing ? `бракує: ${missing}` : live ? 'усе на місці' : 'можна публікувати'}
          </span>
        </h4>
        <ul>
          {checks.map((c) => (
            <li className={c.ok ? 'is-ok' : c.need ? 'is-bad' : 'is-soft'} key={c.key}>
              <span aria-hidden>{c.ok ? '✓' : c.need ? '✗' : '○'}</span>
              {c.ok || !canEdit ? (
                <span>{c.label.charAt(0).toUpperCase() + c.label.slice(1)}</span>
              ) : (
                <button onClick={() => goTo(c.key)} type="button">
                  {`${c.need ? 'Додайте' : 'Варто додати'} ${ADD_WORD[c.key] ?? c.label}`}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {canEdit && live && (
        <button
          className="op-btn op-btn--ghost product-status__act"
          disabled={busy}
          onClick={hide}
          type="button"
        >
          {busy ? 'Ховаємо…' : 'Сховати з сайту'}
        </button>
      )}
    </section>
  )
  // Phones and tablets: the card on top of the form (the sidebar would put it after everything)
  return narrow && top ? createPortal(card, top) : card
}
