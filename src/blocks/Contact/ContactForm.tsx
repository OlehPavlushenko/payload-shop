// Contact form «Напишіть нам» in a card: the form-builder form's text / email / textarea fields (half-width
// ones side by side), checked like the checkout's fields (on leaving a field and on submit, messages in reserved
// lines, the first wrong field focused; the same messages as the form block (blocks/Form): a phone is +380 and
// 9 digits, lib/checkout/options formatPhone, tidied on leaving the field), sent to /api/form-submissions; the
// thank-you note replaces the fields in the same card, which keeps the form's height (nothing below moves). Inputs
// are 16 px on phones (iOS doesn't zoom in). Client component (useState); uses components/ui (button).
'use client'

import { Check } from 'lucide-react'
import React, { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'
import { Accent } from '@/components/Accent'
import { digits, formatPhone } from '@/lib/checkout/options'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'

export type ContactField = {
  type: 'text' | 'email' | 'textarea'
  name: string
  label: string
  required: boolean
  width: number | null
}

type Props = {
  formId: number | string
  heading: string
  submitLabel: string
  fields: ContactField[]
}

const control =
  'w-full rounded-(--radius) border border-input bg-background px-4 text-base text-heading sm:text-[15px] placeholder:text-muted-foreground focus:border-primary focus:outline-none aria-invalid:border-destructive'

export function ContactForm({ formId, heading, submitLabel, fields }: Props) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement>(null)
  // The form's height when it was sent: the thank-you note keeps it
  const [sentHeight, setSentHeight] = useState<number | null>(null)

  // One field's message, or '' when it's fine
  const check = (f: ContactField, raw: unknown) => {
    const v = String(raw ?? '').trim()
    if (f.required && !v) return `Заповніть поле «${capitaliseFirstLetter(f.label || f.name)}».`
    if (f.type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) return 'Перевірте адресу пошти.'
    if (f.name === 'phone' && v && digits(formatPhone(v)).length !== 12)
      return 'Телефон у форматі +380 XX XXX XX XX.'
    return ''
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const next: Record<string, string> = {}
    for (const f of fields) {
      const m = check(f, data.get(f.name))
      if (m) next[f.name] = m
    }
    setErrors(next)
    const first = fields.find((f) => next[f.name])
    if (first) {
      document.getElementById(`contact-${first.name}`)?.focus()
      return
    }
    setState('sending')
    try {
      const res = await fetch('/api/form-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form: formId,
          submissionData: fields.map((f) => ({
            field: f.name,
            value: String(data.get(f.name) ?? '').trim(),
          })),
        }),
      })
      if (res.ok) setSentHeight(formRef.current?.offsetHeight ?? null)
      setState(res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="grid content-start gap-5 rounded-(--radius) bg-muted p-5 sm:p-6 lg:p-8">
      <h2 className="text-xl leading-7 text-heading">
        <Accent text={heading} />
      </h2>
      {state === 'sent' ? (
        // A clear «sent» card at the top of the room the form had (no jump below it; a centred line in a tall empty
        // box read like nothing happened)
        <div
          aria-live="polite"
          className="grid content-start"
          role="status"
          style={sentHeight ? { minHeight: Math.min(sentHeight, 360) } : undefined}
        >
          <div className="grid justify-items-center gap-3 rounded-(--radius) bg-card px-5 py-8 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <Check aria-hidden className="size-6" strokeWidth={2.25} />
            </span>
            <p className="font-heading text-lg font-semibold text-heading">
              Повідомлення надіслано
            </p>
            <p className="max-w-80 text-sm text-balance text-muted-foreground">
              Дякуємо! Ми відповімо в робочий час — зазвичай протягом дня — на вказаний телефон чи
              пошту.
            </p>
            <button
              className="mt-1 text-sm font-medium text-primary underline underline-offset-4"
              onClick={() => setState('idle')}
              type="button"
            >
              Написати ще одне
            </button>
          </div>
        </div>
      ) : (
        <form
          className="grid gap-x-4 gap-y-3 sm:grid-cols-2"
          noValidate
          onSubmit={onSubmit}
          ref={formRef}
        >
          {fields.map((f) => {
            const id = `contact-${f.name}`
            const err = errors[f.name]
            const half = f.type !== 'textarea' && (f.width ?? 100) <= 50
            return (
              <div className={cn('grid gap-1.5', !half && 'sm:col-span-2')} key={f.name}>
                <label className="text-sm font-medium text-heading" htmlFor={id}>
                  {f.label}
                  {f.required && (
                    <span aria-hidden className="text-sale">
                      {' '}
                      *
                    </span>
                  )}
                </label>
                {f.type === 'textarea' ? (
                  <textarea
                    aria-describedby={err ? `${id}-err` : undefined}
                    aria-invalid={!!err}
                    aria-required={f.required || undefined}
                    className={cn(control, 'min-h-36 py-3')}
                    id={id}
                    name={f.name}
                    onBlur={(e) => setErrors((x) => ({ ...x, [f.name]: check(f, e.target.value) }))}
                    onChange={() => err && setErrors((x) => ({ ...x, [f.name]: '' }))}
                    required={f.required}
                  />
                ) : (
                  <input
                    aria-describedby={err ? `${id}-err` : undefined}
                    aria-invalid={!!err}
                    aria-required={f.required || undefined}
                    autoComplete={
                      f.type === 'email'
                        ? 'email'
                        : f.name === 'phone'
                          ? 'tel'
                          : f.name === 'name'
                            ? 'name'
                            : undefined
                    }
                    className={cn(control, 'h-11')}
                    id={id}
                    inputMode={f.name === 'phone' ? 'tel' : undefined}
                    name={f.name}
                    onBlur={(e) => {
                      if (f.name === 'phone' && e.target.value.trim())
                        e.target.value = formatPhone(e.target.value)
                      setErrors((x) => ({ ...x, [f.name]: check(f, e.target.value) }))
                    }}
                    onChange={() => err && setErrors((x) => ({ ...x, [f.name]: '' }))}
                    required={f.required}
                    type={f.type === 'email' ? 'email' : f.name === 'phone' ? 'tel' : 'text'}
                  />
                )}
                <p
                  aria-live="polite"
                  className="min-h-4.5 text-[13px] leading-4.5 text-destructive"
                  id={`${id}-err`}
                >
                  {err}
                </p>
              </div>
            )
          })}
          <div className="grid gap-2 sm:col-span-2">
            <Button className="w-full" disabled={state === 'sending'} type="submit">
              <span className={state === 'sending' ? 'invisible' : undefined}>{submitLabel}</span>
              {state === 'sending' && (
                <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>
              )}
            </Button>
            <p aria-live="polite" className="min-h-5 text-sm text-destructive" role="status">
              {state === 'error'
                ? 'Не вдалося надіслати. Спробуйте ще раз або зателефонуйте нам.'
                : ''}
            </p>
          </div>
        </form>
      )}
    </div>
  )
}
