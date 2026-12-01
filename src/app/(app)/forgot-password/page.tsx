// Forgot-password page: wraps the forgot-password form.
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'

import { ForgotPasswordForm } from '@/components/forms/ForgotPasswordForm'

export default async function ForgotPasswordPage() {
  return (
    <div className="container py-16">
      <ForgotPasswordForm />
    </div>
  )
}

export const metadata: Metadata = {
  description: 'Вкажіть електронну пошту, щоб відновити пароль.',
  openGraph: mergeOpenGraph({
    title: 'Відновлення пароля',
    url: '/forgot-password',
  }),
  title: 'Відновлення пароля',
}
