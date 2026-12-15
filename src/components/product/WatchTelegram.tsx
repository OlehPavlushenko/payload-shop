// «Повідомити в Telegram» (out of stock) and «Стежити за ціною» on the product page: a link to the shop's bot
// (fetched from /next/watch when the button shows, so the click opens Telegram directly); after the click the line
// says «Натисніть Start у Telegram» and asks the server every 3 s for 2 minutes whether the watch was saved, then
// «Готово — напишемо в Telegram». Hidden when the shop has no bot. The line keeps its height in every state.
// `plain` draws the stock link as a quiet text link (under the e-mail form of ./StockAlert) with its own label.
// Client component; lucide icons.
'use client'

import { BellRing, Check, TrendingDown } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { cn } from '@/utilities/cn'

type Kind = 'stock' | 'price'
type State = 'idle' | 'waiting' | 'done'

export function WatchTelegram({
  productId,
  kind,
  className,
  plain = false,
  label: ownLabel,
}: {
  productId: number
  kind: Kind
  className?: string
  plain?: boolean
  label?: string
}) {
  const big = kind === 'stock' && !plain
  const [url, setUrl] = useState<string | null>(null)
  const [state, setState] = useState<State>('idle')

  useEffect(() => {
    let live = true
    fetch(`/next/watch?product=${productId}&kind=${kind}`)
      .then((r) => r.json())
      .then((d) => live && d.ok && setUrl(d.url))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [productId, kind])

  useEffect(() => {
    if (state !== 'waiting') return
    const since = Date.now()
    let n = 0
    const t = window.setInterval(async () => {
      n++
      const d = await fetch(`/next/watch?product=${productId}&kind=${kind}&since=${since}`)
        .then((r) => r.json())
        .catch(() => null)
      if (d?.linked) setState('done')
      if (d?.linked || n >= 40) window.clearInterval(t)
    }, 3000)
    return () => window.clearInterval(t)
  }, [state, productId, kind])

  if (!url) return <div aria-hidden className={cn(big ? 'min-h-12' : 'min-h-6', className)} />

  const Icon = kind === 'stock' ? BellRing : TrendingDown
  const label =
    ownLabel ?? (kind === 'stock' ? 'Повідомити в Telegram, коли зʼявиться' : 'Стежити за ціною')

  if (state === 'done') {
    return (
      <p
        className={cn(
          'flex items-center gap-2 text-sm font-medium text-primary',
          big ? 'min-h-12 justify-center' : 'min-h-6',
          className,
        )}
        role="status"
      >
        <Check aria-hidden className="size-4" /> Готово — напишемо в Telegram
      </p>
    )
  }

  return (
    <a
      className={cn(
        big
          ? 'flex h-12 items-center justify-center gap-2 rounded-(--btn-radius) border border-primary bg-card px-4 text-[15px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground'
          : 'inline-flex min-h-6 items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-heading hover:underline',
        className,
      )}
      href={url}
      title={kind === 'price' ? 'Напишемо в Telegram, коли ціна знизиться' : undefined}
      onClick={() => setState('waiting')}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.9} />
      {state === 'waiting' ? 'Натисніть Start у Telegram…' : label}
    </a>
  )
}
