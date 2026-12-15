// The line under «Обране» on /wishlist: where the list is kept — in the account for a logged-in buyer (it follows
// them to other devices, ./WishlistSync), on this device otherwise, with «Увійдіть» so it isn't lost. Hidden
// (space kept) until the login state is known, so the text doesn't swap in view. Client; uses providers/Auth.
'use client'

import Link from 'next/link'
import React from 'react'

import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'

export function WishlistNote({ className }: { className?: string }) {
  const { user } = useAuth()
  return (
    <p className={cn(className, user === undefined && 'invisible')}>
      {user ? (
        'Товари, які ви зберегли. Список у вашому кабінеті — він з вами на будь-якому пристрої.'
      ) : (
        <>
          Товари, які ви зберегли. Список зберігається на цьому пристрої —{' '}
          <Link
            className="text-heading underline underline-offset-4 hover:text-primary"
            href="/login?redirect=/wishlist"
          >
            увійдіть
          </Link>
          , щоб не загубити його.
        </>
      )}
    </p>
  )
}
