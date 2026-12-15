// Find-order page: a guest looks up an order by e-mail and number (FindOrderForm in AuthShell); the e-mail is
// prefilled for a signed-in buyer. Under the form: «Є кабінет? Увійти · Створити акаунт»; the side panel invites to
// create an account (AuthShell note="account"). Uses Payload auth.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { AuthShell } from '@/components/AuthShell'
import { FindOrderForm } from '@/components/forms/FindOrderForm'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export default async function FindOrderPage() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })

  return (
    <AuthShell
      note="account"
      text="Оформлювали без реєстрації? Вкажіть пошту й номер — надішлемо посилання на замовлення."
      title="Знайти замовлення"
    >
      <FindOrderForm initialEmail={user?.email} />
      {!user && (
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Є кабінет?{' '}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/login"
          >
            Увійти
          </Link>
          {' · '}
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="/create-account"
          >
            Створити акаунт
          </Link>
        </p>
      )}
    </AuthShell>
  )
}

export const metadata: Metadata = {
  description: 'Знайдіть замовлення за електронною поштою та номером.',
  openGraph: mergeOpenGraph({ title: 'Знайти замовлення', url: '/find-order' }),
  robots: { index: false },
  title: 'Знайти замовлення',
}
