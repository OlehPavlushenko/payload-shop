// Sign-up page (AuthShell with the «Вхід · Реєстрація» tabs + CreateAccountForm); a signed-in buyer goes straight
// to their orders. ?redirect= is kept when switching to login.
import type { Metadata } from 'next'

import { AuthShell } from '@/components/AuthShell'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { GoogleButton } from '@/components/forms/GoogleButton'
import { googleLoginOn } from '@/lib/googleLogin.server'
import { CreateAccountForm } from '@/components/forms/CreateAccountForm'
import { redirect } from 'next/navigation'

type SP = Promise<Record<string, string | string[] | undefined>>
const keepQuery = async (sp: SP) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(await sp))
    if (k === 'redirect' && typeof v === 'string') q.set(k, v)
  return q.size ? `?${q}` : ''
}

export default async function CreateAccount({ searchParams }: { searchParams: SP }) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers })

  if (user) {
    redirect('/orders')
  }

  const query = await keepQuery(searchParams)

  return (
    <AuthShell
      query={query}
      tab="register"
      text="Займе хвилину, а замовлення оформлюватимуться швидше."
      title="Створити акаунт"
    >
      {googleLoginOn() && <GoogleButton label="Продовжити через Google" query={query} />}
      <CreateAccountForm />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  robots: { index: false },
  description: 'Створіть акаунт або увійдіть до наявного.',
  openGraph: mergeOpenGraph({
    title: 'Реєстрація',
    url: '/account',
  }),
  title: 'Реєстрація',
}
