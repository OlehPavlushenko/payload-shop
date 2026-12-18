// «Повернути як було» beside a row of a product's «Історія змін» (./index.tsx): asks in our dialog what will change
// («Ціна: 205 ₴ → 199 ₴»), posts to /api/change-log/:id/revert (lib/changeLogRevert.server), says what the site shows
// now and reloads the history (the rollback is a new row on top). Client component: ui/askConfirm, ui/soleToast,
// @payloadcms/ui toast, next/navigation router.refresh.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { askConfirm } from '../ui/askConfirm'
import { soleToast } from '../ui/soleToast'

export function RevertButton({ id, lines }: { id: number; lines: string[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const run = async () => {
    const ok = await askConfirm({
      title: 'Повернути як було?',
      text: `${lines.join('\n')}\n\nЗміна одразу буде на сайті. Залишок повертається лише на цю зміну — продажі після неї лишаються.`,
      ok: 'Повернути',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch(`/api/change-log/${id}/revert`, {
        method: 'POST',
        credentials: 'include',
      })
      const data = (await res.json().catch(() => null)) as { message?: string } | null
      if (!res.ok) throw new Error(data?.message || 'Не вдалося повернути. Спробуйте ще раз.')
      soleToast(data?.message || 'Повернуто.')
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button className="change-history__revert" disabled={busy} onClick={run} type="button">
      {busy ? 'Повертаємо…' : 'Повернути як було'}
    </button>
  )
}
