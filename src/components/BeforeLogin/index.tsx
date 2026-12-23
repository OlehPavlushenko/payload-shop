// Note above the admin login form: this login is for the shop's staff; buyers log in on the storefront.
// On the guest copy (lib/guest) it is the whole page instead: what the visitor will see and «Увійти як гість»;
// components/admin/StaffLogin leaves its form out. Styles: .shop-before-login, .shop-guest-login in src/app/(payload)/custom.scss.
import React from 'react'

import { guestMode } from '@/lib/guest'

export const BeforeLogin: React.FC<{ to?: string | null }> = ({ to }) => {
  const back = to ? `to=${encodeURIComponent(to)}` : ''
  if (guestMode())
    return (
      <form className="shop-guest-login" action={`/next/guest?${back}`} method="post">
        <h1>Демо-магазин</h1>
        <p>
          Замовлення, покупці й цифри вигадані.
          <br />
          Дивіться все, зміни не зберігаються.
        </p>
        <button type="submit">Увійти як гість</button>
        <button
          className="shop-guest-login__shop"
          formAction={`/next/guest?shop&${back}`}
          type="submit"
        >
          Подивитися магазин
        </button>
      </form>
    )
  return (
    <p className="shop-before-login">
      {'Вхід для працівників магазину. Покупці входять '}
      <a href={`${process.env.PAYLOAD_PUBLIC_SERVER_URL ?? ''}/login`}>на сайті</a>.
    </p>
  )
}
