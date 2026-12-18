// Shared bits of the order panel (./index and its cards): the data /api/orders/:id/manage answers, money and date
// formats, the stage list, payment and tracking tones, Label (a button text that keeps its width while busy) and
// copy (to the clipboard with a toast). Uses lib/checkout/options and @payloadcms/ui toast.
'use client'

import { toast } from '@payloadcms/ui'
import React from 'react'

import { ORDER_STAGES, paymentLabel, paymentTone } from '@/lib/checkout/options'
import type { SubInfo } from '@/lib/orders/composition'
import type { Order } from '@/payload-types'
import { kyivTime, uahExact } from '@/lib/admin/format'
import type { TimelineEvent } from '@/lib/orders/timeline'

export type Track = {
  status: string
  stage: 'new' | 'way' | 'ready' | 'good' | 'bad'
  until: string
  place: string
}
export type Data = {
  order: Order
  track: Track | null
  trackUrl: string | null
  others: Pick<Order, 'id' | 'orderNumber' | 'amount' | 'status' | 'createdAt'>[]
  sender: { ready: boolean; place: string; weight: number }
  fiscal: boolean
  codByCarrier: boolean
  /** the subscriptions this order started or belongs to (lib/orders/orderSubs.server) */
  subs?: SubInfo[]
  /** «Хронологія», newest first (lib/orders/timeline.server) */
  timeline?: TimelineEvent[]
}
/** Runs a manage action (POST /api/orders/:id/manage); the page reloads after it unless `reload` is false. */
export type Act = (
  action: string,
  body?: Record<string, unknown>,
  reload?: boolean,
  done?: string,
) => Promise<unknown>

export const uah = uahExact
export const stage = (v?: string | null) => ORDER_STAGES.find((s) => s.value === v)
export const date = (s?: string | null) => kyivTime(s, 'long')

export const STEPS = ORDER_STAGES.filter(
  (s) => !['cancelled', 'refunded', 'partiallyRefunded'].includes(s.value),
)
/** The payment state's label and badge tone (lib/checkout/options). */
export const payStatus = (v?: string | null): [string, string] => [paymentLabel(v), paymentTone(v)]
export const TRACK_TONE: Record<Track['stage'], string> = {
  good: 'good',
  bad: 'bad',
  ready: 'warn',
  way: 'muted',
  new: 'muted',
}

// A button label that keeps its width while busy: both texts share one grid cell, the other one invisible
export function Label({
  busy,
  idle,
  working,
}: {
  busy: boolean
  idle: React.ReactNode
  working: string
}) {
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
