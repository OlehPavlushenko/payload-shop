// Under the order panel's header: the stage stepper Нове → Підтверджене → Відправлене → Отримане (a done step
// shows ✓; click a step to move the order there), or — for a cancelled / refunded order — a red (partly: amber)
// line with the stage and the cancel reason. A step the order can't take yet (unpaid prepayment, «Отримане» before
// «Відправлене»: lib/checkout/stageRules) is greyed with the reason under the stepper. Uses lib/checkout/options and ./shared.
'use client'

import React from 'react'

import { CANCEL_REASONS } from '@/lib/checkout/options'
import { stageBlock } from '@/lib/checkout/stageRules'
import type { Order } from '@/payload-types'

import { stage, STEPS } from './shared'

type Props = {
  order: Order
  busy: string
  toStage: (status: string) => void
  cancelled: boolean
  partly: boolean
}

export function StageBar({ order, busy, toStage, cancelled, partly }: Props) {
  if (cancelled || partly) {
    return (
      <div className={`order-panel__cancelled${partly ? ' is-partly' : ''}`}>
        <b>{stage(order.status)?.label}</b>
        {order.cancelReason && (
          <span>{CANCEL_REASONS.find((r) => r.value === order.cancelReason)?.label}</span>
        )}
      </div>
    )
  }
  const at = STEPS.findIndex((s) => s.value === order.status)
  const why = STEPS.map((s, i) => (i === at ? null : stageBlock(order, s.value)))
  // The reason shown under the stepper: the next step's, else the first blocked one ahead
  // (the order of the steps needs no note: «Отримане — лише після Відправлене» is obvious from «Нове»)
  const note =
    why[at + 1] ?? why.find((w, i) => i > at && w && !w.startsWith('«Отримане» — лише')) ?? null
  return (
    <>
      <ol className="op-steps">
        {STEPS.map((s, i) => (
          <li className={i < at ? 'is-done' : i === at ? 'is-current' : ''} key={s.value}>
            <button
              disabled={!!busy || i === at || !!why[i]}
              onClick={() => toStage(s.value)}
              title={i === at ? s.hint : (why[i] ?? `Перевести в «${s.label}»`)}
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
      {note && <p className="op-note op-note--warn">{note}</p>}
    </>
  )
}
