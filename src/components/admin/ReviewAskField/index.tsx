// «Прохання про відгук» in an order's sidebar (the reviewAsk group's admin Field, read-only): human lines instead of
// the raw fields — «Отримано 10 груд.», «Попросили 16 груд. у Telegram», «Відгук уже залишили», «Не просили: минуло
// понад 45 днів» — in Kyiv time (lib/admin/format kyivDate). The values are written by lib/reviewAsk.server
// (via: telegram / sms / email, or reviewed / late when the ask was skipped for good). Client component on
// @payloadcms/ui useFormFields; ../ui/controls.scss.
'use client'

import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { kyivDate } from '@/lib/admin/format'

import '../ui/controls.scss'

const CHANNEL: Record<string, string> = { telegram: 'у Telegram', sms: 'в SMS', email: 'листом' }

export function ReviewAskField({ path = 'reviewAsk' }: { path?: string }) {
  const [receivedAt, sentAt, via] = useFormFields(([f]) => [
    f[`${path}.receivedAt`]?.value as string | null | undefined,
    f[`${path}.sentAt`]?.value as string | null | undefined,
    f[`${path}.via`]?.value as string | null | undefined,
  ])
  if (!receivedAt) return null
  const asked =
    via === 'reviewed'
      ? 'Відгук уже залишили — не просили'
      : via === 'late'
        ? 'Не просили: минуло понад 45\u00a0днів'
        : sentAt
          ? `Попросили ${kyivDate(sentAt)}${via && CHANNEL[via] ? ` ${CHANNEL[via]}` : ''}`
          : 'Ще не просили — посилання піде само за кілька\u00a0днів'
  return (
    <div className="field-type op-card">
      <h3>Прохання про відгук</h3>
      <p>Отримано {kyivDate(receivedAt)}</p>
      <p className="op-muted">{asked}</p>
    </div>
  )
}
