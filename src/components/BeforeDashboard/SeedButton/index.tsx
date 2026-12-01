// Admin dashboard button that fills the database with demo data via POST /next/seed (Payload UI toast).
'use client'

import React, { Fragment, useCallback, useState, MouseEvent } from 'react'
import { toast } from '@payloadcms/ui'

import './index.scss'

const SuccessMessage: React.FC = () => (
  <div>
    Базу заповнено! Тепер можна{' '}
    <a target="_blank" href="/">
      відкрити сайт
    </a>
  </div>
)

export const SeedButton: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [seeded, setSeeded] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const handleClick = useCallback(
    async (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()

      if (seeded) {
        toast.info('Базу вже заповнено.')
        return
      }
      if (loading) {
        toast.info('Заповнення вже триває.')
        return
      }
      if (error) {
        toast.error(`Сталася помилка. Оновіть сторінку й спробуйте ще раз.`)
        return
      }

      setLoading(true)

      try {
        toast.promise(
          new Promise((resolve, reject) => {
            try {
              fetch('/next/seed', { method: 'POST', credentials: 'include' })
                .then((res) => {
                  if (res.ok) {
                    resolve(true)
                    setSeeded(true)
                  } else {
                    reject('Під час заповнення сталася помилка.')
                  }
                })
                .catch((error) => {
                  reject(error)
                })
            } catch (error) {
              reject(error)
            }
          }),
          {
            loading: 'Заповнюємо демо-даними…',
            success: <SuccessMessage />,
            error: 'Під час заповнення сталася помилка.',
          },
        )
      } catch (err) {
        setError(err)
      }
    },
    [loading, seeded, error],
  )

  let message = ''
  if (loading) message = ' (заповнюємо…)'
  if (seeded) message = ' (готово!)'
  if (error) message = ` (помилка: ${error})`

  return (
    <Fragment>
      <button className="seedButton" onClick={handleClick}>
        Заповнити базу демо-даними
      </button>
      {message}
    </Fragment>
  )
}
