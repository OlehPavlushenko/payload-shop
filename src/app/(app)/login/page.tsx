// Login page (AuthShell with the «Вхід · Реєстрація» tabs + LoginForm); a signed-in buyer goes straight to their
// orders. ?redirect= is kept when switching to sign-up.
import type { Metadata } from 'next'

import { AuthShell } from '@/components/AuthShell'
import React from 'react'

import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { GoogleButton } from '@/components/forms/GoogleButton'
import { googleLoginOn } from '@/lib/googleLogin.server'
import { LoginForm } from '@/components/forms/LoginForm'
import { redirect } from 'next/navigation'

type SP = Promise<Record<string, string | string[] | undefined>>
const keepQuery = async (sp: SP) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(await sp))
    if (k === 'redirect' && typeof v === 'string') q.set(k, v)
  return q.size ? `?${q}` : ''
}

export default async function Login({ searchParams }: { searchParams: SP }) {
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
      tab="login"
      text="Раді бачити знову! Увійдіть, щоб бачити замовлення й оформлювати швидше."
      title="Вхід до кабінету"
    >
      {googleLoginOn() && <GoogleButton label="Увійти через Google" query={query} />}
      <LoginForm />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  robots: { index: false },
  description: 'Увійдіть або створіть акаунт.',
  openGraph: {
    title: 'Вхід',
    url: '/login',
  },
  title: 'Вхід',
}
