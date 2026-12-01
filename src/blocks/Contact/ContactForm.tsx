// Contact form «Напишіть нам» in a card: the form-builder form's text / email / textarea fields (half-width
// ones side by side), checked in the browser, sent to /api/form-submissions; the thank-you note replaces
// the fields in the same card. Client component (useState); uses components/ui (button, input, label, textarea).
'use client'

import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

export type ContactField = {
  type: 'text' | 'email' | 'textarea'
  name: string
  label: string
  required: boolean
  width: number | null
}

type Props = { formId: number | string; heading: string; submitLabel: string; fields: ContactField[] }

const control =
  'w-full rounded-[var(--radius)] border border-input bg-background px-4 text-[15px] text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none aria-invalid:border-destructive'

export function ContactForm({ formId, heading, submitLabel, fields }: Props) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const next: Record<string, string> = {}
    for (const f of fields) {
      const v = String(data.get(f.name) ?? '').trim()
      if (f.required && !v) next[f.name] = 'Заповніть це поле'
      else if (f.type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) next[f.name] = 'Перевірте адресу пошти'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    setState('sending')
    try {
      const res = await fetch('/api/form-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          form: formId,
          submissionData: fields.map((f) => ({ field: f.name, value: String(data.get(f.name) ?? '').trim() })),
        }),
      })
      setState(res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="grid content-start gap-6 rounded-[var(--radius)] bg-muted p-6 lg:p-12">
      <h2 className="text-xl leading-7 text-heading">{heading}</h2>
      {state === 'sent' ? (
        <div aria-live="polite" className="grid gap-2" role="status">
          <p className="font-semibold text-heading">Дякуємо! Повідомлення надіслано.</p>
          <p className="text-muted-foreground">Ми відповімо в робочий час — зазвичай протягом дня.</p>
        </div>
      ) : (
        <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={onSubmit}>
          {fields.map((f) => {
            const id = `contact-${f.name}`
            const err = errors[f.name]
            const half = f.type !== 'textarea' && (f.width ?? 100) <= 50
            return (
              <div className={cn('grid gap-1.5', !half && 'sm:col-span-2')} key={f.name}>
                <label className="text-sm font-medium text-heading" htmlFor={id}>
                  {f.label}
                  {f.required && <span aria-hidden className="text-sale"> *</span>}
                </label>
                {f.type === 'textarea' ? (
                  <textarea
                    aria-describedby={err ? `${id}-err` : undefined}
                    aria-invalid={!!err}
                    className={cn(control, 'min-h-36 py-3')}
                    id={id}
                    name={f.name}
                    required={f.required}
                  />
                ) : (
                  <input
                    aria-describedby={err ? `${id}-err` : undefined}
                    aria-invalid={!!err}
                    autoComplete={f.type === 'email' ? 'email' : f.name === 'phone' ? 'tel' : f.name === 'name' ? 'name' : undefined}
                    className={cn(control, 'h-11')}
                    id={id}
                    inputMode={f.name === 'phone' ? 'tel' : undefined}
                    name={f.name}
                    required={f.required}
                    type={f.type === 'email' ? 'email' : f.name === 'phone' ? 'tel' : 'text'}
                  />
                )}
                <p className="min-h-4 text-xs text-destructive" id={`${id}-err`}>
                  {err}
                </p>
              </div>
            )
          })}
          <div className="grid gap-2 sm:col-span-2">
            <Button className="w-full" disabled={state === 'sending'} type="submit">
              {state === 'sending' ? 'Надсилаємо…' : submitLabel}
            </Button>
            <p aria-live="polite" className="min-h-5 text-sm text-destructive" role="status">
              {state === 'error' ? 'Не вдалося надіслати. Спробуйте ще раз або зателефонуйте нам.' : ''}
            </p>
          </div>
        </form>
      )}
    </div>
  )
}
