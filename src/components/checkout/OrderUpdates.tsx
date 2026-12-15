// Two cards on the thank-you page under the order's status (app/(app)/checkout/thank-you), for buyers with or
// without email:
// - «Статус у Telegram»: «Підписатися» opens t.me/<bot>?start=… (lib/buyerTelegram.server); the card then asks
//   /next/checkout/telegram?check=1 every 3 s (3 min) and turns into «Підписано» once the buyer pressed Start;
// - «Фіскальний чек»: the tax service link when Checkbox made it; «формується» (asks the same route every 4 s for
//   2 min) right after a card payment; for cash on delivery — the carrier gives it at the branch.
// Each card keeps its height while its state changes (no jumps). Client component; lucide-react, ui/button.
'use client'

import { Check, ExternalLink, Loader2, ReceiptText, Send } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'

export type ReceiptState =
  { kind: 'ready'; url: string } | { kind: 'pending' } | { kind: 'carrier' } | null

type Props = {
  order: number
  token: string
  telegramUrl: string | null
  linked: boolean
  receipt: ReceiptState
  email?: string | null
}

const ask = (order: number, token: string, check = false) =>
  fetch(`/next/checkout/telegram?order=${order}&t=${token}${check ? '&check=1' : ''}`, {
    cache: 'no-store',
  })
    .then((r) => r.json() as Promise<{ ok: boolean; linked: boolean; receiptUrl: string | null }>)
    .catch(() => null)

function Card({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-4 rounded-(--radius) bg-card p-5 shadow-sm">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-semibold text-heading">{title}</h2>
        {children}
      </div>
    </div>
  )
}

function TelegramCard({
  order,
  token,
  url,
  linked: initial,
}: {
  order: number
  token: string
  url: string
  linked: boolean
}) {
  const [state, setState] = useState<'idle' | 'waiting' | 'linked'>(initial ? 'linked' : 'idle')
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => void (timer.current && clearInterval(timer.current)), [])

  function start() {
    setState('waiting')
    if (timer.current) clearInterval(timer.current)
    const until = Date.now() + 3 * 60_000
    timer.current = setInterval(async () => {
      const d = await ask(order, token, true)
      if (d?.linked) {
        setState('linked')
        clearInterval(timer.current!)
      } else if (Date.now() > until) {
        setState('idle')
        clearInterval(timer.current!)
      }
    }, 3000)
  }

  return (
    <Card icon={<Send className="size-5" />} title="Статус у Telegram">
      <p className="text-sm text-muted-foreground">
        Підтвердження, номер ТТН і чек — у месенджер, без пошти.
      </p>
      <div className="mt-2 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
        {state === 'linked' ? (
          <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">
            <Check className="size-4" strokeWidth={3} /> Підписано — повідомлення прийдуть у
            Telegram
          </span>
        ) : (
          <>
            <Button
              asChild
              onClick={start}
              size="sm"
              variant={state === 'waiting' ? 'outline' : 'default'}
            >
              <a href={url} rel="noopener noreferrer" target="_blank">
                {state === 'waiting' ? 'Відкрити ще раз' : 'Підписатися в Telegram'}
              </a>
            </Button>
            {state === 'waiting' && (
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Натисніть «Start» у боті
              </span>
            )}
          </>
        )}
      </div>
    </Card>
  )
}

function ReceiptCard({
  order,
  token,
  receipt,
  email,
}: {
  order: number
  token: string
  receipt: NonNullable<ReceiptState>
  email?: string | null
}) {
  const [url, setUrl] = useState(receipt.kind === 'ready' ? receipt.url : null)
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (receipt.kind !== 'pending' || url) return
    const until = Date.now() + 2 * 60_000
    const t = setInterval(async () => {
      const d = await ask(order, token)
      if (d?.receiptUrl) {
        setUrl(d.receiptUrl)
        clearInterval(t)
      } else if (Date.now() > until) {
        setGaveUp(true)
        clearInterval(t)
      }
    }, 4000)
    return () => clearInterval(t)
  }, [order, token, receipt.kind, url])

  return (
    <Card icon={<ReceiptText className="size-5" />} title="Фіскальний чек">
      <p className="text-sm text-muted-foreground">
        {receipt.kind === 'carrier'
          ? 'Чек видасть перевізник, коли сплатите посилку у відділенні.'
          : url
            ? `Чек зареєстровано в податковій${email ? ', копія — на пошту' : ''}.`
            : gaveUp
              ? 'Чек ще формується — посилання буде на цій сторінці й у Telegram.'
              : 'Формуємо чек — посилання з’явиться тут за хвилину.'}
      </p>
      {receipt.kind !== 'carrier' && (
        <div className="mt-2 flex min-h-10 items-center">
          {url ? (
            <Button asChild size="sm" variant="outline">
              <a href={url} rel="noopener noreferrer" target="_blank">
                Відкрити чек <ExternalLink className="size-3.5" />
              </a>
            </Button>
          ) : (
            !gaveUp && (
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Зачекайте…
              </span>
            )
          )}
        </div>
      )}
    </Card>
  )
}

export function OrderUpdates({ order, token, telegramUrl, linked, receipt, email }: Props) {
  if (!telegramUrl && !receipt) return null
  return (
    <div className={telegramUrl && receipt ? 'grid gap-4 md:grid-cols-2' : 'grid gap-4'}>
      {telegramUrl && (
        <TelegramCard linked={linked} order={order} token={token} url={telegramUrl} />
      )}
      {receipt && <ReceiptCard email={email} order={order} receipt={receipt} token={token} />}
    </div>
  )
}
