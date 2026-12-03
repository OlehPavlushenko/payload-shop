// The address form in a dialog, to add or edit an address (shadcn Dialog). The trigger is a small outline button,
// or with `tile` a dashed card «+ Додати адресу» with a line under it (the end of the addresses grid).
'use client'

import { Plus } from 'lucide-react'
import type { DefaultDocumentIDType } from 'payload'
import React, { useState } from 'react'

import { AddressForm } from '@/components/forms/AddressForm'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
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
}

export const CreateAddressModal: React.FC<Props> = ({
  addressID,
  initialData,
  buttonText = 'Додати адресу',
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
            className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-[var(--radius)] border-2 border-dashed border-border bg-card/50 p-5 text-center transition-colors hover:border-primary hover:bg-card"
            type="button"
          >
            <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus aria-hidden className="size-5" />
            </span>
            <span className="font-semibold text-heading">{buttonText}</span>
            {tileText && <span className="max-w-60 text-sm text-muted-foreground">{tileText}</span>}
          </button>
        ) : (
          <Button size="sm" variant="outline">
            {buttonText}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{modalTitle}</DialogTitle>
          <DialogDescription>Адресу буде збережено в кабінеті й підставлено при оформленні.</DialogDescription>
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
