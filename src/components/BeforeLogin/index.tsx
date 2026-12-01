// Note above the admin login form: this login is for site admins, customers log in on the storefront.
import React from 'react'

export const BeforeLogin: React.FC = () => {
  return (
    <div>
      <p>
        <b>Вітаємо в панелі керування!</b>
        {' Тут адміністратори входять, щоб керувати магазином. Покупцям потрібно '}
        <a href={`${process.env.PAYLOAD_PUBLIC_SERVER_URL}/login`}>увійти на сайті</a>
        {', щоб відкрити свій кабінет, історію замовлень тощо.'}
      </p>
    </div>
  )
}
