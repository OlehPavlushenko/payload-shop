// /reset-password?token=…: where the «відновлення пароля» letter leads (collections/Users forgotPassword): a new
// password in AuthShell (ResetPasswordForm), then the cabinet. Not indexed.
import type { Metadata } from 'next'
import React from 'react'

import { AuthShell } from '@/components/AuthShell'
import { ResetPasswordForm } from '@/components/forms/ResetPasswordForm'

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token = '' } = await searchParams
  return (
    <AuthShell
      text="Придумайте новий пароль — і ви одразу потрапите в кабінет."
      title="Новий пароль"
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  )
}

export const metadata: Metadata = { title: 'Новий пароль', robots: { index: false } }
