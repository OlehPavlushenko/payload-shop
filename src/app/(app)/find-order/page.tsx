// Find-order page: guest order lookup form, prefilled with the logged-in user's email.
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React from 'react'
import { FindOrderForm } from '@/components/forms/FindOrderForm'
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers.js'
import configPromise from '@payload-config'

export default async function FindOrderPage() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers })

  return (
    <div className="container py-16">
      <FindOrderForm initialEmail={user?.email} />
    </div>
  )
}

export const metadata: Metadata = {
  description: 'Знайдіть замовлення за електронною поштою та номером.',
  openGraph: mergeOpenGraph({
    title: 'Знайти замовлення',
    url: '/find-order',
  }),
  title: 'Знайти замовлення',
}
