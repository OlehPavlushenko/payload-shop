// Welcome block above the admin dashboard: seed button and first steps (Payload UI Banner, SeedButton).
import { Banner } from '@payloadcms/ui'
import React from 'react'

import { SeedButton } from './SeedButton'
import './index.scss'

const baseClass = 'before-dashboard'

export const BeforeDashboard: React.FC = () => {
  return (
    <div className={baseClass}>
      <Banner className={`${baseClass}__banner`} type="success">
        <h4>Вітаємо в панелі керування!</h4>
      </Banner>
      Що робити далі:
      <ul className={`${baseClass}__instructions`}>
        <li>
          <SeedButton />
          {' (кілька товарів і сторінок для швидкого старту), потім '}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">відкрийте сайт</a>
          {', щоб побачити результат.'}
        </li>
        <li>
          {'Перейдіть у '}
          <a
            href="https://dashboard.stripe.com/test/apikeys"
            rel="noopener noreferrer"
            target="_blank"
          >
            Stripe, щоб отримати API-ключі
          </a>
          {
            '. За потреби створіть акаунт, скопіюйте ключі у змінні середовища й перезапустіть сервер. Докладніше в '
          }
          <a
            href="https://github.com/payloadcms/payload/blob/3.x/templates/ecommerce/README.md#stripe"
            rel="noopener noreferrer"
            target="_blank"
          >
            README
          </a>
          {'.'}
        </li>
        <li>
          {'Змініть '}
          <a
            href="https://payloadcms.com/docs/configuration/collections"
            rel="noopener noreferrer"
            target="_blank"
          >
            колекції
          </a>
          {' та додайте '}
          <a
            href="https://payloadcms.com/docs/fields/overview"
            rel="noopener noreferrer"
            target="_blank"
          >
            поля
          </a>
          {' за потреби. Якщо ви вперше працюєте з Payload, перегляньте розділ '}
          <a
            href="https://payloadcms.com/docs/getting-started/what-is-payload"
            rel="noopener noreferrer"
            target="_blank"
          >
            Getting Started
          </a>
          {' у документації.'}
        </li>
      </ul>
      {'Порада: цей блок є '}
      <a
        href="https://payloadcms.com/docs/admin/components#base-component-overrides"
        rel="noopener noreferrer"
        target="_blank"
      >
        власним компонентом
      </a>
      , його можна прибрати будь-коли в <strong>payload.config</strong>.
    </div>
  )
}
