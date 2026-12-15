// /account/profile «Профіль»: the buyer's name and e-mail, then the password, as two cards (forms/AccountForm).
// Not signed in → /login.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { PasswordForm, ProfileForm } from '@/components/forms/AccountForm'
import { AccountHeading } from '@/components/account/AccountHeading'

export default async function ProfilePage() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user)
    redirect(
      `/login?redirect=/account/profile&warning=${encodeURIComponent('Увійдіть, щоб відкрити особистий кабінет.')}`,
    )

  return (
    <>
      <AccountHeading
        text="Ім’я, пошта й пароль. Ім’я та пошта підставляються в оформлення замовлення."
        title="Профіль"
      />
      <ProfileForm />
      <PasswordForm />
    </>
  )
}

export const metadata: Metadata = { title: 'Профіль', robots: { index: false } }
