// Under the order panel's header: the stage stepper Нове → Підтверджене → Відправлене → Отримане (a done step
// shows ✓; click a step to move the order there), or — for a cancelled / refunded order — a red (partly: amber)
// line with the stage and the cancel reason. Uses lib/checkout/options and ./shared.
'use client'

import React from 'react'

import { CANCEL_REASONS } from '@/lib/checkout/options'
import type { Order } from '@/payload-types'

import { stage, STEPS } from './shared'

type Props = { order: Order; busy: string; toStage: (status: string) => void; cancelled: boolean; partly: boolean }

export function StageBar({ order, busy, toStage, cancelled, partly }: Props) {
  if (cancelled || partly) {
    return (
      <div className={`order-panel__cancelled${partly ? ' is-partly' : ''}`}>
        <b>{stage(order.status)?.label}</b>
        {order.cancelReason && <span>{CANCEL_REASONS.find((r) => r.value === order.cancelReason)?.label}</span>}
      </div>
    )
  }
  const at = STEPS.findIndex((s) => s.value === order.status)
  return (
    <ol className="op-steps">
      {STEPS.map((s, i) => (
        <li className={i < at ? 'is-done' : i === at ? 'is-current' : ''} key={s.value}>
          <button
            disabled={!!busy || i === at}
            onClick={() => toStage(s.value)}
            title={i === at ? s.hint : `Перевести в «${s.label}»`}
            type="button"
          >
            <span className="op-steps__dot">{i < at ? '✓' : i + 1}</span>
            <span className="op-steps__text">
              <b>{s.label}</b>
              <small>{s.hint}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}
