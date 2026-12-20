// /verify-email?token=…: where the «Підтвердіть пошту» letter leads (collections/Users auth.verify). Confirms the
// e-mail on the server, moves the buyer's guest orders on that address into the cabinet (lib/linkGuestOrders.server)
// and says so; a used or wrong link gets a clear message. AuthShell look, not indexed. Payload Local API.
import configPromise from '@payload-config'
import { CircleCheck, CircleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { AuthShell } from '@/components/AuthShell'
import { Button } from '@/components/ui/button'
import { linkGuestOrders } from '@/lib/linkGuestOrders.server'

type Result = { ok: false } | { ok: true; name: string; linked: number }
// The same link opened again within minutes (a second render, a mail scanner, a double click) shows the same
// success instead of «already used»
const recent = new Map<string, { at: number; r: Promise<Result> }>()

function confirm(token: string): Promise<Result> {
  if (!token) return Promise.resolve({ ok: false })
  const seen = recent.get(token)
  if (seen && Date.now() - seen.at < 10 * 60_000) return seen.r
  // Kept while it runs too: two renders at once share one confirmation
  const r = confirmOnce(token)
  recent.set(token, { at: Date.now(), r })
  // A failed confirmation is not kept (the next try asks again)
  void r.then((x) => !x.ok && recent.delete(token)).catch(() => recent.delete(token))
  return r
}

async function confirmOnce(token: string): Promise<Result> {
  const payload = await getPayload({ config: configPromise })
  // The account this link belongs to (the token is cleared once used)
  const { docs } = await payload.find({
    collection: 'users',
    where: { _verificationToken: { equals: token } } as never,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const user = docs[0]
  if (!user) return { ok: false }
  try {
    await payload.verifyEmail({ collection: 'users', token })
  } catch {
    return { ok: false }
  }
  const linked = await linkGuestOrders(payload, user)
  return { ok: true, name: user.name ?? '', linked }
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token = '' } = await searchParams
  const r = await confirm(token)

  if (!r.ok) {
    return (
      <AuthShell
        text="Посилання вже використане або неправильне. Якщо пошту вже підтверджено — просто увійдіть."
        title="Не вдалося підтвердити"
      >
        <div className="grid gap-5">
          <p className="flex items-start gap-3 rounded-lg bg-muted px-4 py-3 text-sm text-heading">
            <CircleAlert
              aria-hidden
              className="mt-px size-5 shrink-0 text-muted-foreground"
              strokeWidth={2}
            />
            <span>Потрібне нове посилання? Увійдіть — і ми надішлемо його ще раз.</span>
          </p>
          <Button asChild size="lg">
            <Link href="/login">Увійти</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      text={
        r.name.trim()
          ? `Дякуємо, ${r.name.trim()}! Тепер можна увійти в кабінет.`
          : 'Дякуємо! Тепер можна увійти в кабінет.'
      }
      title="Пошту підтверджено"
    >
      <div className="grid gap-5">
        {/* The check sits with its message in one note (a lone icon read like something was missing next to it) */}
        <p className="flex items-start gap-3 rounded-lg bg-primary/10 px-4 py-3 text-sm text-heading">
          <CircleCheck aria-hidden className="mt-px size-5 shrink-0 text-primary" strokeWidth={2} />
          <span>
            Адресу підтверджено.
            {r.linked === 1
              ? ' Ваше замовлення без реєстрації вже в кабінеті.'
              : r.linked > 1
                ? ` Ваші замовлення без реєстрації (${r.linked}) вже в кабінеті.`
                : ''}
          </span>
        </p>
        <Button asChild size="lg">
          <Link href="/login?redirect=/orders">Увійти</Link>
        </Button>
      </div>
    </AuthShell>
  )
}

export const metadata: Metadata = { title: 'Підтвердження пошти', robots: { index: false } }
