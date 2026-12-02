// Login page (AuthShell + LoginForm); a signed-in buyer goes straight to their orders.
import type { Metadata } from 'next'

import { AuthShell } from '@/components/AuthShell'
import React from 'react'

import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { LoginForm } from '@/components/forms/LoginForm'
import { redirect } from 'next/navigation'

export default async function Login() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers })

  if (user) {
    redirect('/orders')
  }

  return (
    <AuthShell text="Щоб бачити замовлення, відстежувати посилки й оформлювати швидше." title="Вхід">
      <LoginForm />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  description: 'Увійдіть або створіть акаунт.',
  openGraph: {
    title: 'Вхід',
    url: '/login',
  },
  title: 'Вхід',
}
