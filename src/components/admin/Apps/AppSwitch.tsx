// The on/off switch of one app on «Додатки» (components/admin/Apps): saves through POST
// /api/globals/shop-apps/toggle (`setting`: a built-in app, its own setting is switched; mode «offer»: the developer's
// «Запропоновано» switch), then refreshes the page (the menu shows or hides the app's links). The label next to
// it keeps its width («Увімкнено» / «Вимкнено» / «Зберігаємо…» in one reserved box). Client component.
'use client'

import { useRouter } from 'next/navigation'
import React, { useState, useTransition } from 'react'

export function AppSwitch({
  app,
  label,
  on,
  setting,
  mode = 'on',
  disabled,
}: {
  app: string
  label: string
  on: boolean
  setting?: boolean
  mode?: 'on' | 'offer'
  disabled?: boolean
}) {
  const router = useRouter()
  const [state, setState] = useState(on)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const flip = async () => {
    const next = !state
    setSaving(true)
    setError(null)
    try {
      const r = await fetch('/api/globals/shop-apps/toggle', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'offer'
            ? { key: app, offer: next }
            : { key: app, on: next, ...(setting ? { setting: true } : {}) },
        ),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || 'Не вдалося зберегти')
      setState(j.on === true)
      startTransition(() => router.refresh())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="shop-apps__switch" data-mode={mode}>
      <button
        aria-checked={state}
        aria-label={label}
        className="shop-apps__toggle"
        disabled={saving || disabled}
        onClick={flip}
        role="switch"
        type="button"
      >
        <span />
      </button>
      <small data-on={state || undefined}>
        {saving
          ? 'Зберігаємо…'
          : error
            ? 'Помилка'
            : mode === 'offer'
              ? state
                ? 'Запропоновано'
                : 'Не пропонується'
              : state
                ? 'Увімкнено'
                : 'Вимкнено'}
      </small>
      {error && <em title={error}>{error}</em>}
    </div>
  )
}
