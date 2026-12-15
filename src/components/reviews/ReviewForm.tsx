// «Написати відгук» (client): a dialog with a star picker (1–5, keyboard too), name, email (optional, never shown;
// «Підтверджена покупка» comes from a signed-in account or the order's review link, lib/reviews.server), the text and up to 3 photos (resized in the browser to ≤1600 px
// WebP/JPEG before upload; a row of fixed-size tiles, so nothing moves); sent as form data to POST /next/reviews,
// then «Дякуємо! Відгук з’явиться після перевірки». On the «Відгук після отримання» page (components/reviews/OrderReview)
// it gets the order's signed reference (no e-mail field: the order verifies it), the buyer's name, the stars chosen on
// the card and its own trigger; onSent tells the card. Uses Radix Dialog, ui/button, ui/input, lucide icons.
'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Camera, Check, Loader2, Star, X } from 'lucide-react'
import React, { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/utilities/cn'

type Picked = { blob: Blob; url: string }

// A photo scaled down to ≤1600 px on the longer side, as WebP (or JPEG where WebP can't be encoded)
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const as = (type: string) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85))
  const webp = await as('image/webp')
  const out = webp && webp.type === 'image/webp' ? webp : await as('image/jpeg')
  if (!out) throw new Error('encode')
  return out
}

type Props = {
  productId: number
  productTitle: string
  variant?: 'default' | 'outline'
  orderRef?: string
  defaultName?: string
  /** Controlled opening (the order page opens it from the card's stars) */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  initialRating?: number
  onSent?: (rating: number) => void
  /** No trigger button: the caller opens it */
  noTrigger?: boolean
}

export function ReviewForm({
  productId,
  productTitle,
  variant = 'default',
  orderRef,
  defaultName,
  open: openProp,
  onOpenChange,
  initialRating = 0,
  onSent,
  noTrigger,
}: Props) {
  const [openOwn, setOpenOwn] = useState(false)
  const open = openProp ?? openOwn
  const setOpen = (o: boolean) => {
    setOpenOwn(o)
    onOpenChange?.(o)
  }
  const [rating, setRating] = useState(initialRating)
  const [seenInitial, setSeenInitial] = useState(initialRating)
  if (initialRating !== seenInitial) {
    setSeenInitial(initialRating)
    if (initialRating) setRating(initialRating)
  }
  const [hover, setHover] = useState(0)
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState('')
  const honeypot = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState<Picked[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  async function pick(list: FileList | null) {
    if (!list) return
    setError('')
    const room = 3 - photos.length
    const next: Picked[] = []
    for (const f of [...list].slice(0, room)) {
      try {
        const blob = await shrink(f)
        if (blob.size > 4 * 1024 * 1024) throw new Error('big')
        next.push({ blob, url: URL.createObjectURL(blob) })
      } catch {
        setError('Це фото не вдалося відкрити. Оберіть JPG, PNG або WebP.')
      }
    }
    if (list.length > room) setError('Можна додати до 3 фото')
    setPhotos((p) => [...p, ...next])
    if (fileInput.current) fileInput.current.value = ''
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!rating) return setError('Поставте оцінку від 1 до 5 зірок')
    setError('')
    setState('sending')
    try {
      const body = new FormData()
      body.set('product', String(productId))
      body.set('rating', String(rating))
      body.set('name', String(f.get('name') ?? ''))
      body.set('email', String(f.get('email') ?? ''))
      body.set('text', String(f.get('text') ?? ''))
      body.set('company', honeypot.current?.value ?? '')
      if (orderRef) body.set('order', orderRef)
      photos.forEach((p, i) =>
        body.append(
          'photos',
          p.blob,
          `photo-${i + 1}.${p.blob.type === 'image/webp' ? 'webp' : 'jpg'}`,
        ),
      )
      const r = await fetch('/next/reviews', { method: 'POST', body })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      setState('done')
      onSent?.(rating)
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
          photos.forEach((p) => URL.revokeObjectURL(p.url))
          setPhotos([])
        }
      }}
      open={open}
    >
      {!noTrigger && (
        <DialogPrimitive.Trigger asChild>
          <Button className="h-11 px-6" variant={variant}>
            Написати відгук
          </Button>
        </DialogPrimitive.Trigger>
      )}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[4px]" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 max-h-[92vh] w-[calc(100%-2.5rem)] max-w-125 -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-card p-6 shadow-[0_24px_60px_rgb(0_0_0/0.18)] outline-none">
          <DialogPrimitive.Close
            aria-label="Закрити"
            className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="size-5" strokeWidth={1.8} />
          </DialogPrimitive.Close>
          {state === 'done' ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-7" strokeWidth={3} />
              </span>
              <DialogPrimitive.Title className="font-heading text-xl font-bold text-heading">
                Дякуємо за відгук!
              </DialogPrimitive.Title>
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
              <DialogPrimitive.Title className="pr-8 font-heading text-xl font-bold text-heading">
                Ваш відгук
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="-mt-2 text-sm text-muted-foreground">
                {productTitle}
              </DialogPrimitive.Description>
              <fieldset>
                <legend className="mb-2 text-sm text-foreground">Оцінка *</legend>
                <div className="-ml-1.5 flex" onMouseLeave={() => setHover(0)} role="radiogroup">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label
                      className="flex size-10 cursor-pointer items-center justify-center rounded-md has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
                      key={n}
                      onMouseEnter={() => setHover(n)}
                    >
                      <input
                        checked={rating === n}
                        className="sr-only"
                        name="rating"
                        onChange={() => setRating(n)}
                        type="radio"
                        value={n}
                      />
                      <span className="sr-only">{n} з 5</span>
                      <Star
                        aria-hidden
                        className={cn(
                          'size-8',
                          n <= shown
                            ? 'fill-amber-400 text-amber-400'
                            : 'fill-muted text-muted-foreground/40',
                        )}
                        strokeWidth={1.5}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex flex-col gap-1.5 text-sm">
                Ім’я *
                <Input
                  autoComplete="given-name"
                  className="h-11 placeholder:text-muted-foreground/70"
                  defaultValue={defaultName}
                  maxLength={60}
                  name="name"
                  placeholder="Олена"
                  required
                />
              </label>
              {!orderRef && (
                <label className="flex flex-col gap-1.5 text-sm">
                  Електронна пошта (необов’язково)
                  <Input
                    autoComplete="email"
                    className="h-11 placeholder:text-muted-foreground/70"
                    name="email"
                    placeholder="Та, з якою замовляли"
                    type="email"
                  />
                  <span className="text-xs text-muted-foreground">
                    Не показується. «Підтверджена покупка» — якщо ви увійшли в кабінет
                  </span>
                </label>
              )}
              <label className="flex flex-col gap-1.5 text-sm">
                Відгук *
                <textarea
                  className="min-h-28 rounded-(--radius) border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground/70 sm:text-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  maxLength={2000}
                  name="text"
                  placeholder="Що сподобалось, як допомогло, кому радите"
                  required
                />
              </label>
              <div className="flex flex-col gap-1.5 text-sm">
                <span>Фото (необовʼязково, до 3)</span>
                <div className="flex gap-2">
                  {photos.map((p, i) => (
                    <span
                      className="relative size-16 overflow-hidden rounded-(--radius) bg-muted"
                      key={p.url}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img alt={`Фото ${i + 1}`} className="size-full object-cover" src={p.url} />
                      <button
                        aria-label={`Прибрати фото ${i + 1}`}
                        className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"
                        onClick={() => {
                          URL.revokeObjectURL(p.url)
                          setPhotos((all) => all.filter((x) => x !== p))
                        }}
                        type="button"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                  {photos.length < 3 && (
                    <button
                      className="flex size-16 flex-col items-center justify-center gap-0.5 rounded-(--radius) border border-dashed border-input text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                      onClick={() => fileInput.current?.click()}
                      type="button"
                    >
                      <Camera aria-hidden className="size-5" strokeWidth={1.6} />
                      Додати
                    </button>
                  )}
                </div>
                <input
                  accept="image/jpeg,image/png,image/webp,image/heic,image/*"
                  className="sr-only"
                  multiple
                  onChange={(e) => pick(e.target.files)}
                  ref={fileInput}
                  tabIndex={-1}
                  type="file"
                />
              </div>
              <input
                aria-hidden
                autoComplete="off"
                className="absolute -left-[9999px] size-px opacity-0"
                name="company"
                ref={honeypot}
                tabIndex={-1}
              />
              <p aria-live="polite" className="-my-2 min-h-5 text-sm text-destructive">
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
