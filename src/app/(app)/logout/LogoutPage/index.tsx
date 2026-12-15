// Logout view: signs out via the Auth provider on open, then a card «Ви вийшли з кабінету» with the way back to the
// shop or to sign in again. The card keeps its size while signing out (no jump). Client component; lucide icon.
'use client'

import { LogOut } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/Auth'

export const LogoutPage: React.FC = () => {
  const { logout } = useAuth()
  const [done, setDone] = useState(false)

  useEffect(() => {
    logout()
      .catch(() => {})
      .finally(() => setDone(true))
  }, [logout])

  return (
    <section className="bg-muted py-12 md:py-20">
      <div className="container">
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-[calc(var(--radius)*1.4)] border border-border bg-card p-8 text-center shadow-[0_16px_40px_rgb(31_51_32/0.08)] md:p-10">
          <span className="grid size-16 place-items-center rounded-full bg-secondary text-primary">
            <LogOut aria-hidden className="size-7" strokeWidth={1.6} />
          </span>
          <h1 aria-live="polite" className="font-heading text-2xl font-bold text-heading">
            {done ? 'Ви вийшли з кабінету' : 'Виходимо…'}
          </h1>
          <p className="text-[15px] text-muted-foreground">
            Кошик у цьому браузері зберігся, а «Обране» — у вашому акаунті. Повертайтеся!
          </p>
          <div className="mt-2 grid w-full gap-2 sm:grid-cols-2">
            <Button asChild>
              <Link href="/shop">До каталогу</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/login">Увійти знову</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
