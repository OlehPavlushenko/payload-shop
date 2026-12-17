'use client'
// «Статус» on top of the product form's sidebar (a UI field, no data): where the product is — «На сайті», «Чернетка —
// покупці не бачать», «На сайті · є неопубліковані зміни» — with the autosave line, a visible «Сховати з сайту»
// (POST /api/products/bulk { action: 'draft' }, the list's own route; the page reloads with the new state) and
// «Готовність»: what publishing needs (photo, price or variants, a category, brand or «Підбірка» — packaging lives in a
// «Підбірка» only; the same rules as readyToPublish in lib/productHooks.server) and what is worth adding (description), each a link that
// scrolls to its field and focuses it. Up to 1024 px the sidebar comes after the whole form, so a short state line is also
// put on top of the form (a portal). Read-only staff see the state without the button.
// Client component: @payloadcms/ui useDocumentInfo / useFormFields / toast; ./index.scss.
import { toast, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import './index.scss'

type Lexical = { root?: { children?: { children?: { text?: string }[] }[] } }

/** Whether the rich text has any typed text. */
const hasText = (v: unknown) =>
  !!(v as Lexical)?.root?.children?.some((p) => p.children?.some((t) => (t.text ?? '').trim()))

// Where each «Готовність» link goes: the field's box and what to focus in it
const TARGETS: Record<string, { box: string; focus: string }> = {
  gallery: { box: '#field-gallery', focus: 'button, a[href], label' },
  priceInUAH: { box: '#field-priceInUAH', focus: 'input' },
  categories: { box: '#field-categories', focus: 'select' },
  description: { box: '.product-description-field', focus: '[contenteditable="true"]' },
}

/** Scrolls to a field and focuses it; on another tab, opens «Основне» once and tries again. */
function goTo(key: string, retried = false) {
  const t = TARGETS[key]
  const box = t && document.querySelector<HTMLElement>(t.box)
  if (!box) {
    if (retried) return
    document.querySelector<HTMLElement>('.tabs-field__tab-button')?.click()
    setTimeout(() => goTo(key, true), 120)
    return
  }
  box.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const target = box.matches(t.focus) ? box : box.querySelector<HTMLElement>(t.focus)
  target?.focus({ preventScroll: true })
}

export function ProductStatus() {
  const { id, hasPublishedDoc, unpublishedVersionCount, docPermissions } = useDocumentInfo()
  const v = useFormFields(([fields]) => ({
    price: Number(fields.priceInUAH?.value) || 0,
    variants: !!fields.enableVariants?.value,
    photos: Number(fields.gallery?.value) || 0,
    categories: Array.isArray(fields.categories?.value)
      ? (fields.categories.value as unknown[])
      : [],
    description: hasText(fields.description?.value),
  }))
  const [busy, setBusy] = useState(false)
  const [top, setTop] = useState<HTMLElement | null>(null)
  const canEdit = !!docPermissions?.update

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
  const state = !live
    ? { tone: 'draft', label: 'Чернетка — покупці не бачать' }
    : pending
      ? { tone: 'pending', label: 'На сайті · є неопубліковані зміни' }
      : { tone: 'live', label: 'На сайті' }

  const menuCount = v.categories.length
  const checks = [
    { key: 'gallery', label: 'фото', ok: v.photos > 0, need: true },
    {
      key: 'priceInUAH',
      label: v.variants ? 'ціна — у варіантах' : 'ціна',
      ok: v.variants || v.price > 0,
      need: true,
    },
    { key: 'categories', label: 'категорія', ok: menuCount > 0, need: true },
    { key: 'description', label: 'опис', ok: v.description, need: false },
  ]
  const missing = checks.filter((c) => c.need && !c.ok).length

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
      window.location.reload()
    } catch {
      toast.error('Не вдалося сховати товар. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  if (!id) return null
  const dot = <span aria-hidden className="product-status__dot" />
  return (
    <>
      {top &&
        createPortal(
          <div className={`product-status-top is-${state.tone}`}>
            {dot}
            <b>{state.label}</b>
            {missing > 0 && canEdit && <a href="#product-status">Бракує: {missing}</a>}
          </div>,
          top,
        )}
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
              'Зміни зберігаються самі. Щоб товар з’явився на сайті — «Опублікувати».'
            )
          ) : (
            <>
              Тут лише перегляд — товари змінює <span className="nowrap">контент-менеджер</span>.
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
                    {c.need ? `Додайте: ${c.label}` : `Варто додати: ${c.label}`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {canEdit && live && (
          <button
            className="op-btn op-btn--ghost product-status__hide"
            disabled={busy}
            onClick={hide}
            type="button"
          >
            {busy ? 'Ховаємо…' : 'Сховати з сайту'}
          </button>
        )}
      </section>
    </>
  )
}
