// «Коди» tab of a discount (docs/DISCOUNTS.md §6.2): how many one-off codes lead to it and how many are used, the
// latest ones, and the generator — prefix (NEWS-), length 6–12, how many (up to 10 000), uses per code — plus
// «Завантажити CSV» (code, created, used, order). Codes come from an alphabet without look-alikes. Once a discount
// has codes, its own name stops working as a code. Only for discounts «промокодом», after the first save. Calls
// /api/discounts/:id/codes (lib/discounts/adminEndpoints). Uses @payloadcms/ui (useDocumentInfo, useFormFields, toast).
'use client'

import { pluralUk } from '@/lib/plural'
import { toast, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import './index.scss'

type Info = {
  total: number
  used: number
  recent: { code: string; timesUsed: number; usageLimit: number; lastOrder: number | null }[]
}

export const CodesPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const automatic = useFormFields(([f]) => f.trigger?.value === 'automatic')
  const [info, setInfo] = useState<Info | null>(null)
  const [form, setForm] = useState({ prefix: '', length: '8', count: '100', usageLimit: '1' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    if (!id) return
    fetch(`/api/discounts/${id}/codes`, { credentials: 'include' })
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo({ total: 0, used: 0, recent: [] }))
  }, [id])
  useEffect(load, [load])

  if (!id)
    return <p className="dsc-note">Спершу збережіть знижку — потім тут можна створити коди.</p>
  if (automatic)
    return (
      <p className="dsc-note">
        Автоматична знижка діє без коду. Щоб роздавати коди, оберіть «Як вмикається: Промокодом».
      </p>
    )

  async function generate() {
    setBusy(true)
    try {
      const r = await fetch(`/api/discounts/${id}/codes`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          length: Number(form.length),
          count: Number(form.count),
          usageLimit: Number(form.usageLimit),
        }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message || 'Не вдалося створити коди')
      toast.success(`Створено ${d.created} ${pluralUk(d.created, ['код', 'коди', 'кодів'])}`)
      load()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const sample = `${form.prefix.toUpperCase().replace(/[^A-Z0-9-]/g, '')}${'7K2QMXPA4RTB'.slice(0, Math.min(12, Math.max(6, Number(form.length) || 8)))}`

  return (
    <div className="dsc-panel">
      <div className="dsc-stats">
        <div>
          <span>Кодів</span>
          <b>{info ? info.total.toLocaleString('uk-UA') : '…'}</b>
        </div>
        <div>
          <span>Використано</span>
          <b>{info ? info.used.toLocaleString('uk-UA') : '…'}</b>
        </div>
        <div className="dsc-stats__action">
          <a
            className="btn btn--style-secondary btn--size-small"
            href={`/api/discounts/${id}/codes.csv`}
          >
            Завантажити CSV
          </a>
        </div>
      </div>

      <section className="dsc-card">
        <h4>Створити коди</h4>
        <div className="dsc-form">
          <label>
            <span>Префікс</span>
            <input onChange={set('prefix')} placeholder="NEWS-" value={form.prefix} />
          </label>
          <label>
            <span>Довжина (6–12)</span>
            <input max={12} min={6} onChange={set('length')} type="number" value={form.length} />
          </label>
          <label>
            <span>Скільки (до 10 000)</span>
            <input max={10000} min={1} onChange={set('count')} type="number" value={form.count} />
          </label>
          <label>
            <span>Разів на код</span>
            <input
              max={1000}
              min={1}
              onChange={set('usageLimit')}
              type="number"
              value={form.usageLimit}
            />
          </label>
        </div>
        <p className="dsc-note">
          Приклад: <code>{sample}</code>. Без схожих символів (0/O, 1/I). Після створення кодів сама
          назва знижки як код не діє.
        </p>
        <button
          className="btn btn--style-primary btn--size-small"
          disabled={busy}
          onClick={generate}
          type="button"
        >
          {busy ? 'Створюємо…' : 'Створити коди'}
        </button>
      </section>

      {!!info?.recent.length && (
        <section className="dsc-card">
          <h4>Останні коди</h4>
          <ul className="dsc-codes">
            {info.recent.map((c) => (
              <li key={c.code}>
                <code>{c.code}</code>
                <span>
                  {c.timesUsed > 0
                    ? `використано ${c.timesUsed}/${c.usageLimit}${c.lastOrder ? ` · №${c.lastOrder}` : ''}`
                    : 'вільний'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
