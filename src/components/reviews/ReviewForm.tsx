// «Написати відгук» (client): a dialog with a star picker (1–5, keyboard too), name, email (optional — it marks
// «Підтверджена покупка» when it matches an order) and the text; sent to POST /next/reviews, then «Дякуємо!
// Відгук з’явиться після перевірки». Uses Radix Dialog, ui/button, ui/input, lucide icons.
'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Check, Loader2, Star, X } from 'lucide-react'
import React, { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/utilities/cn'

export function ReviewForm({ productId, productTitle, variant = 'default' }: { productId: number; productTitle: string; variant?: 'default' | 'outline' }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState('')
  const honeypot = useRef<HTMLInputElement>(null)

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!rating) return setError('Поставте оцінку від 1 до 5 зірок')
    setError('')
    setState('sending')
    try {
      const r = await fetch('/next/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: productId,
          rating,
          name: f.get('name'),
          email: f.get('email'),
          text: f.get('text'),
          company: honeypot.current?.value ?? '',
        }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      setState('done')
    } catch (err) {
      setError((err as Error).message || 'Не вдалося надіслати')
      setState('idle')
    }
  }

  const shown = hover || rating
  return (
    <DialogPrimitive.Root
      onOpenChange={(o) => {
        setOpen(o)
        if (!o && state === 'done') {
          setState('idle')
          setRating(0)
        }
      }}
      open={open}
    >
      <DialogPrimitive.Trigger asChild>
        <Button className="h-11 px-6" variant={variant}>
          Написати відгук
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[4px]" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-[calc(100%-2.5rem)] max-w-[500px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-card p-6 shadow-[0_24px_60px_rgb(0_0_0/0.18)] outline-none">
          <DialogPrimitive.Close aria-label="Закрити" className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full hover:bg-muted">
            <X className="size-5" strokeWidth={1.8} />
          </DialogPrimitive.Close>
          {state === 'done' ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-7" strokeWidth={3} />
              </span>
              <DialogPrimitive.Title className="font-heading text-xl font-bold text-heading">Дякуємо за відгук!</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-sm text-muted-foreground">
                Він з’явиться на сторінці після перевірки — зазвичай протягом дня.
              </DialogPrimitive.Description>
              <DialogPrimitive.Close asChild>
                <Button className="mt-2 w-full" variant="outline">
                  Добре
                </Button>
              </DialogPrimitive.Close>
            </div>
          ) : (
            <form className="flex flex-col gap-4" noValidate onSubmit={send}>
              <DialogPrimitive.Title className="pr-8 font-heading text-xl font-bold text-heading">Ваш відгук</DialogPrimitive.Title>
              <DialogPrimitive.Description className="-mt-2 text-sm text-muted-foreground">{productTitle}</DialogPrimitive.Description>
              <fieldset>
                <legend className="mb-2 text-sm text-foreground">Оцінка *</legend>
                <div className="flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label className="cursor-pointer rounded-md p-0.5 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50" key={n} onMouseEnter={() => setHover(n)}>
                      <input checked={rating === n} className="sr-only" name="rating" onChange={() => setRating(n)} type="radio" value={n} />
                      <span className="sr-only">{n} з 5</span>
                      <Star aria-hidden className={cn('size-8', n <= shown ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted-foreground/40')} strokeWidth={1.5} />
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex flex-col gap-1.5 text-sm">
                Ім’я *
                <Input autoComplete="given-name" className="h-11" maxLength={60} name="name" placeholder="Олена" required />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                Email (необов’язково)
                <Input autoComplete="email" className="h-11" name="email" placeholder="Позначимо «Підтверджена покупка»" type="email" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                Відгук *
                <textarea
                  className="min-h-28 rounded-[var(--radius)] border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  maxLength={2000}
                  name="text"
                  placeholder="Що сподобалось, як допомогло, кому радите"
                  required
                />
              </label>
              <input aria-hidden autoComplete="off" className="absolute -left-[9999px] size-px opacity-0" name="company" ref={honeypot} tabIndex={-1} />
              <p aria-live="polite" className="min-h-5 text-sm text-destructive">
                {error}
              </p>
              <Button className="h-12 w-full" disabled={state === 'sending'} type="submit">
                {state === 'sending' && <Loader2 className="size-4 animate-spin" />}
                Надіслати відгук
              </Button>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
