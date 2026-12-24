// The address form in a dialog, to add or edit an address (shadcn Dialog). The trigger is a small outline button,
// or with `tile` a dashed card «+ Додати адресу» with a line under it (the end of the addresses grid).
'use client'

import { Plus } from 'lucide-react'
import type { DefaultDocumentIDType } from 'payload'
import { cn } from '@/utilities/cn'
import React, { useState } from 'react'

import { AddressForm } from '@/components/forms/AddressForm'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import type { Address } from '@/payload-types'

type Props = {
  addressID?: DefaultDocumentIDType
  initialData?: Partial<Omit<Address, 'country'>> & { country?: string }
  buttonText?: string
  modalTitle?: string
  callback?: (address: Partial<Address>) => void
  skipSubmission?: boolean
  disabled?: boolean
  /** A dashed «Додати адресу» card instead of a button. */
  tile?: boolean
  tileText?: string
  /** Extra classes for the tile (AddressListing: the whole row when it is the only one). */
  className?: string
}

export const CreateAddressModal: React.FC<Props> = ({
  addressID,
  initialData,
  buttonText = 'Додати адресу',
  className,
  modalTitle = 'Нова адреса',
  callback,
  skipSubmission,
  disabled,
  tile,
  tileText,
}) => {
  const [open, setOpen] = useState(false)

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger asChild disabled={disabled}>
        {tile ? (
          <button
            className={cn(
              'flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card p-5 text-center transition-colors hover:border-primary',
              className,
            )}
            type="button"
          >
            <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus aria-hidden className="size-5" />
            </span>
            <span className="font-semibold text-heading">{buttonText}</span>
            {tileText && (
              <span className="max-w-72 text-sm text-balance text-muted-foreground">
                {tileText}
              </span>
            )}
          </button>
        ) : (
          <Button className="h-10" size="sm" variant="outline">
            {buttonText}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{modalTitle}</DialogTitle>
          <DialogDescription>
            Адресу буде збережено в кабінеті й підставлено при оформленні.
          </DialogDescription>
        </DialogHeader>
        <AddressForm
          addressID={addressID}
          callback={(data) => {
            setOpen(false)
            callback?.(data)
          }}
          initialData={initialData}
          skipSubmission={skipSubmission}
        />
      </DialogContent>
    </Dialog>
  )
}
