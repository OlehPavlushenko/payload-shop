// The buyer's saved addresses as a grid of cards (AddressItem) with a dashed «Додати адресу» tile at the end; none
// yet → just the tile with a line on what addresses are for. Client component on the ecommerce plugin's
// useAddresses; the tile opens CreateAddressModal.
'use client'

import { useAddresses } from '@payloadcms/plugin-ecommerce/client/react'
import React from 'react'

import { AddressItem } from '@/components/addresses/AddressItem'
import { CreateAddressModal } from '@/components/addresses/CreateAddressModal'

export const AddressListing: React.FC = () => {
  const { addresses } = useAddresses()
  const list = addresses ?? []

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {list.map((address) => (
        <AddressItem address={address} key={address.id} />
      ))}
      <CreateAddressModal
        className={list.length ? undefined : 'sm:col-span-2'}
        tile
        tileText={
          list.length
            ? 'Ще одна адреса для доставки'
            : 'Збережіть адресу — при оформленні вона підставиться сама'
        }
      />
    </div>
  )
}
