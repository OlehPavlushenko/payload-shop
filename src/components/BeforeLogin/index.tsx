// Note above the admin login form: this login is for the shop's staff; buyers log in on the storefront.
// One short muted line (styles: .shop-before-login in src/app/(payload)/custom.scss).
import React from 'react'

export const BeforeLogin: React.FC = () => {
  return (
    <p className="shop-before-login">
      {'Вхід для працівників магазину. Покупці входять '}
      <a href={`${process.env.PAYLOAD_PUBLIC_SERVER_URL ?? ''}/login`}>на сайті</a>.
    </p>
  )
}
