// One saved address as a card: the name and phone, the address lines, the city and country, «Редагувати»
// (opens the address modal) and «Видалити» (./DeleteAddressButton); `actions` replaces the default action, `hideActions` drops it. Client component;
// country names in Ukrainian (Intl.DisplayNames); lucide icon.
'use client'

import { MapPin } from 'lucide-react'
import React from 'react'

import { CreateAddressModal } from '@/components/addresses/CreateAddressModal'
import { DeleteAddressButton } from '@/components/addresses/DeleteAddressButton'
import type { Address } from '@/payload-types'

const countryNames = new Intl.DisplayNames(['uk'], { type: 'region' })

type Props = {
  address: Partial<Omit<Address, 'country'>> & { country?: string }
  actions?: React.ReactNode
  beforeActions?: React.ReactNode
  afterActions?: React.ReactNode
  hideActions?: boolean
}

export const AddressItem: React.FC<Props> = ({
  address,
  actions,
  hideActions = false,
  beforeActions,
  afterActions,
}) => {
  if (!address) return null
  const name = [address.firstName, address.lastName].filter(Boolean).join(' ')
  const place = [address.city, address.state, address.postalCode].filter(Boolean).join(', ')

  return (
    <article className="flex min-h-44 flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary">
          <MapPin aria-hidden className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 text-sm leading-6">
          <p className="font-semibold text-heading">{name || 'Адреса'}</p>
          {address.phone && <p className="text-muted-foreground">{address.phone}</p>}
          <p className="text-foreground">
            {address.addressLine1}
            {address.addressLine2 && <>, {address.addressLine2}</>}
          </p>
          {place && <p className="text-foreground">{place}</p>}
          {address.country && (
            <p className="text-muted-foreground">
              {countryNames.of(address.country) ?? address.country}
            </p>
          )}
        </div>
      </div>
      {!hideActions && address.id && (
        <div className="mt-auto flex flex-wrap gap-2">
          {actions ?? (
            <>
              {beforeActions}
              <CreateAddressModal
                addressID={address.id}
                buttonText="Редагувати"
                initialData={address}
                modalTitle="Редагувати адресу"
              />
              <DeleteAddressButton
                id={address.id}
                line={[address.addressLine1, address.addressLine2, address.city]
                  .filter(Boolean)
                  .join(', ')}
              />
              {afterActions}
            </>
          )}
        </div>
      )}
    </article>
  )
}
