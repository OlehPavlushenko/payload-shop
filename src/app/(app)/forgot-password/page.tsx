// Forgot-password page: the form in AuthShell.
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'

import { AuthShell } from '@/components/AuthShell'
import { ForgotPasswordForm } from '@/components/forms/ForgotPasswordForm'

export default async function ForgotPasswordPage() {
  return (
    <AuthShell
      text="Вкажіть email акаунта — надішлемо посилання для нового пароля."
      title="Відновлення пароля"
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}

export const metadata: Metadata = {
  robots: { index: false },
  description: 'Вкажіть електронну пошту, щоб відновити пароль.',
  openGraph: mergeOpenGraph({
    title: 'Відновлення пароля',
    url: '/forgot-password',
  }),
  title: 'Відновлення пароля',
}
