// /account/addresses «Адреси»: the buyer's saved delivery addresses as cards with «Редагувати» and a «Додати адресу»
// tile (AddressListing). Not signed in → /login. Uses Payload auth.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { AddressListing } from '@/components/addresses/AddressListing'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

export default async function AddressesPage() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user) redirect(`/login?redirect=/account/addresses&warning=${encodeURIComponent('Увійдіть, щоб відкрити особистий кабінет.')}`)

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-heading text-2xl font-bold text-heading">Адреси</h2>
        <p className="mt-1 text-sm text-muted-foreground">Куди привезти замовлення: адреса для курʼєра або Укрпошти.</p>
      </div>
      <AddressListing />
    </section>
  )
}

export const metadata: Metadata = {
  description: 'Ваші адреси доставки.',
  openGraph: mergeOpenGraph({ title: 'Адреси', url: '/account/addresses' }),
  robots: { index: false },
  title: 'Адреси',
}
