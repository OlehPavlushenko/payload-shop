// «Щось не виходить? Передзвоніть мені» under the checkout's confirm button (always there, so nothing appears or
// moves): a dialog with name and phone — «Чекаю дзвінка» sends them with the form and cart so far to
// POST /next/checkout/callback (the manager gets a Telegram alert); then «Дякуємо, передзвонимо!». Uses Radix
// Dialog, ui/input, ui/button and lib/checkout/options formatPhone.
'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Check, Loader2, X } from 'lucide-react'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { readAttribution } from '@/lib/attribution'
import { digits, formatPhone } from '@/lib/phone'
import { type CheckoutForm } from '@/lib/checkout/options'

type Props = {
  draftKey: string
  form: CheckoutForm
  items: { product: number | null; variant: number | null; quantity: number }[]
  /** Stand out after an error, as BioHarmony's link does */
  highlight?: boolean
}

export function CallbackDialog({ draftKey, form, items, highlight }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState('')

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (digits(formatPhone(phone)).length !== 12)
      return setError('Вкажіть телефон у форматі +380 XX XXX XX XX')
    setError('')
    setState('sending')
    try {
      const r = await fetch('/next/checkout/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: draftKey,
          name,
          phone: formatPhone(phone),
          form: { ...form, fullName: form.fullName || name },
          items,
          attribution: readAttribution(),
        }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      setState('done')
    } catch (err) {
      setError((err as Error).message || 'Не вдалося надіслати. Спробуйте ще раз.')
      setState('idle')
    }
  }

  return (
    <DialogPrimitive.Root
      onOpenChange={(o) => {
        setOpen(o)
        // Opening: the name and phone already typed in the form, where these are still empty
        if (o) {
          setName((n) => n || form.fullName.split(' ')[0] || '')
          setPhone((p) => p || form.phone)
        }
        if (!o && state === 'done') setState('idle')
      }}
      open={open}
    >
      <DialogPrimitive.Trigger
        className={`mx-auto text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${highlight ? 'font-semibold text-heading' : 'text-muted-foreground'}`}
        type="button"
      >
        Щось не виходить?{' '}
        <span className="text-primary underline underline-offset-2">Передзвоніть мені</span>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[4px]" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2.5rem)] max-w-110 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-card p-6 shadow-[0_24px_60px_rgb(0_0_0/0.18)] outline-none">
          <DialogPrimitive.Close
            aria-label="Закрити"
            className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="size-5" strokeWidth={1.8} />
          </DialogPrimitive.Close>
          {state === 'done' ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center" role="status">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-7" strokeWidth={3} />
              </span>
              <DialogPrimitive.Title className="font-heading text-xl font-bold text-heading">
                Дякуємо, передзвонимо!
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-sm text-muted-foreground">
                Менеджер зателефонує в робочий час. Якщо захочете — можна й далі оформити
                самостійно: усе, що ви ввели, збережено.
              </DialogPrimitive.Description>
              <DialogPrimitive.Close asChild>
                <Button className="mt-2 w-full" variant="outline">
                  Добре
                </Button>
              </DialogPrimitive.Close>
            </div>
          ) : (
            <form className="flex flex-col gap-4" noValidate onSubmit={send}>
              <DialogPrimitive.Title className="pr-8 font-heading text-xl font-bold text-heading">
                Передзвонимо й оформимо разом
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-sm text-muted-foreground">
                Залиште ім’я та телефон: менеджер зателефонує в робочий час і допоможе з доставкою
                та оплатою. Товари з кошика вже бачимо.
              </DialogPrimitive.Description>
              <label className="flex flex-col gap-1.5 text-sm">
                Ім’я
                <Input
                  autoComplete="name"
                  className="h-12"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Олена"
                  value={name}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                Телефон *
                <Input
                  autoComplete="tel"
                  className="h-12 tabular-nums"
                  inputMode="tel"
                  onBlur={() => phone && setPhone(formatPhone(phone))}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+380 __ ___ __ __"
                  type="tel"
                  value={phone}
                />
              </label>
              <p aria-live="polite" className="min-h-5 text-sm text-destructive">
                {error}
              </p>
              <Button className="h-12 w-full" disabled={state === 'sending'} type="submit">
                {state === 'sending' && <Loader2 className="size-4 animate-spin" />}
                Чекаю дзвінка
              </Button>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
