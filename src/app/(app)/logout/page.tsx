// Logout page: the client logout view (signs out, then the way back to the shop).
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'

import { LogoutPage } from './LogoutPage'

export default async function Logout() {
  return <LogoutPage />
}

export const metadata: Metadata = {
  robots: { index: false },
  description: 'Ви вийшли з акаунта.',
  openGraph: mergeOpenGraph({
    title: 'Вихід',
    url: '/logout',
  }),
  title: 'Вихід',
}
