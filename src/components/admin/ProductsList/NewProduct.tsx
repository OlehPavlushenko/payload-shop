'use client'
// «+ Додати товар» in the products list (client component): a small dialog «Назва товару → Створити» instead of
// Payload's create page, which saves an empty draft the moment it opens (autosave). «Створити» saves a draft with the
// name (POST /api/products?draft=true) and opens the product's form. Opens by itself on ?new=1 — where the proxy
// (src/proxy.ts) sends /admin/collections/products/create. Uses the .op-dialog / .op-input / .op-btn admin classes
// (components/admin/ui/controls.scss), .new-product__field (./index.scss) and Payload's toast.
import { toast } from '@payloadcms/ui'
import { useRouter, useSearchParams } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

const BASE = '/admin/collections/products'

export function NewProduct() {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)

  const open = () => {
    dialog.current?.showModal()
    input.current?.focus()
  }
  const close = () => dialog.current?.close()

  // ?new=1 (the old «Створити» address, Ctrl+K, the dashboard): open at once and drop the flag from the address, so
  // the next ?new=1 on this same page opens it again
  const asked = useSearchParams().get('new') === '1'
  useEffect(() => {
    if (!asked) return
    open()
    const url = new URL(window.location.href)
    url.searchParams.delete('new')
    window.history.replaceState(null, '', url)
  }, [asked])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = title.trim()
    if (!name || busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/products?draft=true&depth=0', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: name, _status: 'draft' }),
      })
      const data = (await res.json().catch(() => null)) as { doc?: { id?: number } } | null
      const id = data?.doc?.id
      if (!res.ok || !id) throw new Error()
      router.push(`${BASE}/${id}`)
    } catch {
      toast.error('Не вдалося створити товар. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  return (
    <>
      <button className="op-btn op-btn--primary" onClick={open} type="button">
        + Додати товар
      </button>
      <dialog
        aria-label="Новий товар"
        className="op-dialog"
        onClick={(e) => e.target === e.currentTarget && close()}
        ref={dialog}
      >
        <form className="op-dialog__box" onSubmit={create}>
          <header className="op-dialog__head">
            <h2>Новий товар</h2>
            <button aria-label="Закрити" className="op-dialog__x" onClick={close} type="button">
              ×
            </button>
          </header>
          <label className="new-product__field">
            <span className="op-dialog__hint">Назва товару</span>
            <input
              autoComplete="off"
              className="op-input op-input--wide"
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Напр.: Крем для обличчя зволожувальний, 50 мл"
              ref={input}
              required
              value={title}
            />
          </label>
          <p className="op-muted">
            Далі — фото, ціна й опис. Товар зберігається сам як чернетка; покупці побачать його
            після «Опублікувати».
          </p>
          <div className="op-row">
            <button
              className="op-btn op-btn--primary"
              disabled={busy || !title.trim()}
              type="submit"
            >
              {busy ? 'Створюємо…' : 'Створити'}
            </button>
            <button className="op-btn op-btn--ghost" onClick={close} type="button">
              Скасувати
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
