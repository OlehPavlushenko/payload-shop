// The admin's sign-in page (admin.components.views.login) instead of Payload's: the same look, plus the second step —
// a code from the app — for accounts that turned it on (./Form, lib/twoStep.server). On the guest copy (lib/guest) only
// the «Увійти як гість» block of components/BeforeLogin is shown.
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { getSafeRedirect } from 'payload/shared'
import React from 'react'

import { ShopLogo } from '@/components/admin/Graphics'
import { BeforeLogin } from '@/components/BeforeLogin'
import { guestMode, guestTarget } from '@/lib/guest'

import { StaffLoginForm } from './Form'

export function StaffLogin({ initPageResult, searchParams }: AdminViewServerProps) {
  const to = getSafeRedirect({
    fallbackTo: '/admin',
    redirectTo: searchParams?.redirect ?? '',
  })
  if (initPageResult.req.user) redirect(to)
  return (
    <>
      <div className="login__brand">
        <ShopLogo />
      </div>
      <BeforeLogin to={guestTarget(searchParams?.to ?? searchParams?.redirect)} />
      {!guestMode() && <StaffLoginForm to={to} />}
    </>
  )
}
