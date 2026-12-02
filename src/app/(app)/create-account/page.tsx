// Sign-up page (AuthShell + CreateAccountForm); a signed-in buyer goes straight to their orders.
import type { Metadata } from 'next'

import { AuthShell } from '@/components/AuthShell'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { CreateAccountForm } from '@/components/forms/CreateAccountForm'
import { redirect } from 'next/navigation'

export default async function CreateAccount() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers })

  if (user) {
    redirect('/orders')
  }

  return (
    <AuthShell text="Займе хвилину. Замовлення, оформлені раніше на цей email, з’являться в кабінеті." title="Реєстрація">
      <CreateAccountForm />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  description: 'Створіть акаунт або увійдіть до наявного.',
  openGraph: mergeOpenGraph({
    title: 'Реєстрація',
    url: '/account',
  }),
  title: 'Реєстрація',
}
