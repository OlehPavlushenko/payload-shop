// A password field with a show / hide eye button inside it (the button keeps its place; the field's text never
// moves). Forwards everything to the shared Input, so react-hook-form's register() works as with Input. Client
// component; lucide icons.
'use client'

import { Eye, EyeOff } from 'lucide-react'
import React, { useState } from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/utilities/cn'

export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<'input'>, 'type'>
>(function PasswordInput({ className, ...props }, ref) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input
        className={cn('pr-11', className)}
        ref={ref}
        type={shown ? 'text' : 'password'}
        {...props}
      />
      <button
        aria-label={shown ? 'Сховати пароль' : 'Показати пароль'}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground transition-colors hover:text-heading"
        onClick={() => setShown((v) => !v)}
        tabIndex={-1}
        type="button"
      >
        {shown ? (
          <EyeOff aria-hidden className="size-4.5" />
        ) : (
          <Eye aria-hidden className="size-4.5" />
        )}
      </button>
    </div>
  )
})
