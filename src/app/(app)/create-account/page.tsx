// Sign-up page: redirects logged-in users to the account, otherwise shows the create-account form.
import type { Metadata } from 'next'

import { RenderParams } from '@/components/RenderParams'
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
    redirect(`/account?warning=${encodeURIComponent('Ви вже увійшли.')}`)
  }

  return (
    <div className="container py-16">
      <h1 className="text-xl mb-4">Реєстрація</h1>
      <RenderParams />
      <CreateAccountForm />
    </div>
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
