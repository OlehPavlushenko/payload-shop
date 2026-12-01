// Login page: redirects logged-in users to the account, otherwise shows the login form.
import type { Metadata } from 'next'

import { RenderParams } from '@/components/RenderParams'
import Link from 'next/link'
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
    redirect(`/account?warning=${encodeURIComponent('Ви вже увійшли.')}`)
  }

  return (
    <div className="container">
      <div className="max-w-xl mx-auto my-12">
        <RenderParams />

        <h1 className="mb-4 text-[1.8rem]">Вхід</h1>
        <p className="mb-8">
          {`Увійдіть, щоб керувати акаунтом, переглядати історію замовлень тощо. Щоб керувати всіма користувачами, `}
          <Link href="/admin/collections/users">увійдіть в адмін-панель</Link>.
        </p>
        <LoginForm />
      </div>
    </div>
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
