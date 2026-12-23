// /verify-email?token=…: where the «Підтвердіть пошту» letter leads (collections/Users auth.verify). Opening the link
// changes nothing (mail scanners open links too): the page shows whose address it is and VerifyEmailForm asks for the
// account's password or a new one (POST /next/auth/verify says why). A used or wrong link gets a clear message.
// AuthShell look, not indexed. Payload Local API.
import configPromise from '@payload-config'
import { CircleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { AuthShell } from '@/components/AuthShell'
import { VerifyEmailForm } from '@/components/forms/VerifyEmailForm'
import { Button } from '@/components/ui/button'

async function emailOf(token: string): Promise<string | null> {
  if (!token) return null
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'users',
    where: { _verificationToken: { equals: token } } as never,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { email: true },
  })
  return docs[0]?.email ?? null
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const { token: raw } = await searchParams
  const token = typeof raw === 'string' ? raw.slice(0, 100) : ''
  const email = await emailOf(token)

  if (!email) {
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
        <>
          Адреса <b className="wrap-anywhere text-heading">{email}</b>. Лишився один крок: введіть
          пароль, щоб ніхто інший не відкрив кабінет на вашу пошту.
        </>
      }
      title="Підтвердіть пошту"
    >
      <VerifyEmailForm email={email} token={token} />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  title: 'Підтвердження пошти',
  robots: { index: false },
  referrer: 'no-referrer',
}
