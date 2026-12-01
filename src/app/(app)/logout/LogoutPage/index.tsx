// Logout view: logs out via the Auth provider and offers links to the shop or to log in again.
'use client'

import { useAuth } from '@/providers/Auth'
import Link from 'next/link'
import React, { Fragment, useEffect, useState } from 'react'

export const LogoutPage: React.FC = (props) => {
  const { logout } = useAuth()
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const performLogout = async () => {
      try {
        await logout()
        setSuccess('Ви вийшли з акаунта.')
      } catch (_) {
        setError('Ви вже вийшли з акаунта.')
      }
    }

    void performLogout()
  }, [logout])

  return (
    <Fragment>
      {(error || success) && (
        <div className="prose dark:prose-invert">
          <h1>{error || success}</h1>
          <p>
            Що далі?
            <Fragment>
              {' '}
              <Link href="/search">Перейти до покупок</Link>
            </Fragment>
            {` або `}
            <Link href="/login">увійти знову</Link>.
          </p>
        </div>
      )}
    </Fragment>
  )
}
