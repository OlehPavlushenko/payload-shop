// The checkout's money extras beside the promo code (components/checkout/CheckoutPage):
// - useMoney(total): the bonus rules and balance (GET /next/bonus), the applied gift certificate (POST
//   /next/gift-card/check) and the arithmetic the server repeats (lib/bonuses: bonuses first, up to the settings'
//   share; then the certificate, up to what is left) → { bonusUse, giftUse, toPay, earn };
// - GiftCardField: «Маю сертифікат» (a quiet link) → code field + outline «Застосувати» → a chip «GIFT-… · залишок N ₴»;
// - BonusToggle: «Списати N бонусів (= N ₴)» for a logged-in buyer with a balance;
// - EarnNote: «+N бонусів за це замовлення» (guests: «увійдіть, щоб отримати»).
// Messages sit in reserved lines (the summary doesn't jump). Client components; formatUAH, lib/bonuses.
'use client'

import { Gift, Sparkles, X } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { bonusEarned, bonusMaxSpend, bonusWord, type BonusSettings } from '@/lib/bonuses'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

type BonusInfo = BonusSettings & { loggedIn: boolean; balance: number }
type GiftApplied = { code: string; balance: number }

export function useMoney(total: number) {
  const [info, setInfo] = useState<BonusInfo | null>(null)
  const [useBonus, setUseBonus] = useState(false)
  const [gift, setGift] = useState<GiftApplied | null>(null)

  useEffect(() => {
    let live = true
    fetch('/next/bonus', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: BonusInfo | null) => live && d && setInfo(d))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const rules = info ?? { enabled: false, percent: 0, maxShare: 0 }
  const canSpend = !!info?.enabled && info.loggedIn && info.balance >= 100
  const bonusUse = useBonus && canSpend ? Math.min(Math.floor(info!.balance / 100) * 100, bonusMaxSpend(total, rules)) : 0
  const afterBonus = total - bonusUse
  const giftUse = gift ? Math.min(gift.balance, afterBonus) : 0
  const earn = info?.enabled ? bonusEarned(afterBonus, rules) : 0

  async function applyGift(code: string): Promise<string | null> {
    const res = await fetch('/next/gift-card/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
    const d = await res.json().catch(() => ({}))
    if (!d.ok) return d.message || 'Не вдалося перевірити код.'
    setGift({ code: d.code, balance: d.balance })
    return null
  }

  return {
    info,
    canSpend,
    useBonus: useBonus && canSpend,
    setUseBonus,
    bonusUse,
    gift,
    giftUse,
    applyGift,
    removeGift: () => setGift(null),
    toPay: afterBonus - giftUse,
    earn,
  }
}

type State = ReturnType<typeof useMoney>

export function GiftCardField({ state, className }: { state: State; className?: string }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (state.gift) {
    return (
      <div className={cn('flex min-h-9 flex-wrap items-center gap-2 text-sm', className)}>
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-1 pl-3 font-semibold text-heading">
          <Gift aria-hidden className="size-3.5" />
          {state.gift.code}
          <span className="font-normal text-muted-foreground">· залишок {formatUAH(state.gift.balance)}</span>
          <button aria-label="Прибрати сертифікат" className="ml-0.5 flex size-6 items-center justify-center rounded-full hover:bg-card" onClick={state.removeGift} type="button">
            <X className="size-3.5" />
          </button>
        </span>
      </div>
    )
  }

  if (!open) {
    return (
      <button className={cn('flex min-h-9 items-center gap-1.5 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline', className)} onClick={() => setOpen(true)} type="button">
        <Gift aria-hidden className="size-4" />
        Маю сертифікат
      </button>
    )
  }

  return (
    <form
      className={cn('text-sm', className)}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!value.trim()) return
        setBusy(true)
        const msg = await state.applyGift(value)
        setBusy(false)
        setError(msg)
        if (!msg) setValue('')
      }}
    >
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Код сертифіката</span>
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            autoCapitalize="characters"
            autoComplete="off"
            className="h-10 w-full rounded-[var(--radius)] border border-input bg-card px-3 text-heading uppercase placeholder:normal-case placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            placeholder="GIFT-XXXX-XXXX"
            value={value}
          />
        </label>
        <button
          className="relative h-10 rounded-[var(--radius)] border border-input bg-card px-4 font-semibold text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          disabled={busy || !value.trim()}
          type="submit"
        >
          <span className={busy ? 'invisible' : undefined}>Застосувати</span>
          {busy && <span className="absolute inset-0 grid place-items-center">…</span>}
        </button>
      </div>
      <p className="mt-1.5 min-h-5 text-xs text-destructive" role="alert">
        {error}
      </p>
    </form>
  )
}

export function BonusToggle({ state, total }: { state: State; total: number }) {
  if (!state.canSpend) return null
  const most = Math.min(Math.floor(state.info!.balance / 100) * 100, bonusMaxSpend(total, state.info!))
  if (most <= 0) return null
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-heading">
      <input checked={state.useBonus} className="size-4 accent-[var(--color-primary)]" onChange={(e) => state.setUseBonus(e.target.checked)} type="checkbox" />
      <Sparkles aria-hidden className="size-4 text-primary" />
      <span>
        Списати {bonusWord(most / 100)} <span className="text-muted-foreground">(= {formatUAH(most)}, на рахунку {formatUAH(state.info!.balance)})</span>
      </span>
    </label>
  )
}

export function EarnNote({ state }: { state: State }) {
  // The line is always there (empty while the rules load): the summary keeps its height
  const n = state.earn / 100
  return (
    <p className="min-h-5 text-right text-xs text-muted-foreground">
      {state.info?.enabled && n > 0 &&
        (state.info.loggedIn ? (
          <>
            <b className="text-primary">+{bonusWord(n)}</b> за це замовлення
          </>
        ) : (
          <>
            <Link className="font-semibold text-primary underline-offset-4 hover:underline" href="/login?redirect=/checkout">
              Увійдіть
            </Link>
            , щоб отримати <b className="text-primary">+{bonusWord(n)}</b>
          </>
        ))}
    </p>
  )
}
