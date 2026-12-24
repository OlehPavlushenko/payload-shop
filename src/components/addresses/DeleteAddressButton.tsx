// «Видалити» on a saved address's card: asks once in a small dialog (the address is repeated there), then deletes it
// (./useSavedAddresses deleteAddress). A failure is said in the dialog, in a reserved line, and nothing is lost.
'use client'

import { Loader2, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

import { deleteAddress } from './useSavedAddresses'

export function DeleteAddressButton({ id, line }: { id: number; line: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')

  const remove = async () => {
    setBusy(true)
    setFailed('')
    try {
      await deleteAddress(id)
      // The card goes with this dialog; the cabinet's overview counts the addresses on the server
      setOpen(false)
      router.refresh()
    } catch (e) {
      setFailed((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        if (busy) return
        setFailed('')
        setOpen(next)
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button
          className="h-10 text-muted-foreground hover:text-destructive"
          size="sm"
          type="button"
          variant="ghost"
        >
          <Trash2 aria-hidden />
          Видалити
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Видалити адресу?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {line && <span className="block text-foreground">{line}</span>}
            На ваші замовлення це не вплине.
          </DialogDescription>
        </DialogHeader>
        <p
          aria-live="polite"
          className="-my-2 min-h-5 text-center text-sm text-destructive sm:text-left"
        >
          {failed}
        </p>
        <DialogFooter>
          <DialogClose asChild>
            <Button className="h-11" disabled={busy} type="button" variant="outline">
              Залишити
            </Button>
          </DialogClose>
          <Button
            className="h-11 sm:min-w-32"
            disabled={busy}
            onClick={() => void remove()}
            type="button"
            variant="destructive"
          >
            {busy && <Loader2 aria-hidden className="animate-spin" />}
            Видалити
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
