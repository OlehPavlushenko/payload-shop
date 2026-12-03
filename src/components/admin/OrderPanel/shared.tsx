// Shared bits of the order panel (./index and its cards): the data /api/orders/:id/manage answers, money and date
// formats, the stage list, payment and tracking tones, Label (a button text that keeps its width while busy) and
// copy (to the clipboard with a toast). Uses lib/checkout/options and @payloadcms/ui toast.
'use client'

import { toast } from '@payloadcms/ui'
import React from 'react'

import { ORDER_STAGES } from '@/lib/checkout/options'
import type { Order } from '@/payload-types'

export type Track = { status: string; stage: 'new' | 'way' | 'ready' | 'good' | 'bad'; until: string; place: string }
export type Data = {
  order: Order
  track: Track | null
  trackUrl: string | null
  others: Pick<Order, 'id' | 'orderNumber' | 'amount' | 'status' | 'createdAt'>[]
  sender: { ready: boolean; place: string; weight: number }
  fiscal: boolean
}
/** Runs a manage action (POST /api/orders/:id/manage); the page reloads after it unless `reload` is false. */
export type Act = (action: string, body?: Record<string, unknown>, reload?: boolean) => Promise<unknown>

export const uah = (kop?: number | null) =>
  `${((kop ?? 0) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₴`
export const stage = (v?: string | null) => ORDER_STAGES.find((s) => s.value === v)
export const date = (s?: string | null) =>
  s ? new Date(s).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''

export const STEPS = ORDER_STAGES.filter((s) => !['cancelled', 'refunded', 'partiallyRefunded'].includes(s.value))
export const PAY_STATUS: Record<string, [string, string]> = {
  paid: ['Оплачено', 'good'],
  pending: ['Очікує оплати', 'warn'],
  failed: ['Оплата не пройшла', 'bad'],
  cod: ['При отриманні', 'muted'],
  partiallyRefunded: ['Частково повернуто', 'warn'],
  refunded: ['Гроші повернуто', 'muted'],
}
export const TRACK_TONE: Record<Track['stage'], string> = { good: 'good', bad: 'bad', ready: 'warn', way: 'muted', new: 'muted' }

// A button label that keeps its width while busy: both texts share one grid cell, the other one invisible
export function Label({ busy, idle, working }: { busy: boolean; idle: React.ReactNode; working: string }) {
  return (
    <span className="op-swap">
      <span aria-hidden={busy || undefined} style={busy ? { visibility: 'hidden' } : undefined}>
        {idle}
      </span>
      <span aria-hidden={!busy || undefined} style={busy ? undefined : { visibility: 'hidden' }}>
        {working}
      </span>
    </span>
  )
}

export const copy = (text: string, what = 'Скопійовано') =>
  navigator.clipboard.writeText(text).then(
    () => toast.success(what),
    () => toast.error('Не вдалося скопіювати'),
  )
