// «Нове замовлення» in the admin (/admin/orders/new, a custom view; the «+ Нове замовлення» button on the orders
// list): a manager takes an order from a buyer who phoned or wrote in Instagram / Viber / Telegram. The form is
// ./NewOrderForm (client); the order is made on the server by the checkout's own placeOrder
// (collections/Orders/endpoints/manual). Server component in ui/AdminPage (role «orders»).
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'

import { NewOrderForm } from './NewOrderForm'
import './index.scss'

export function NewOrder(props: AdminViewServerProps) {
  return (
    <AdminPage
      actions={
        <Link className="op-btn" href="/admin/collections/orders">
          ← До замовлень
        </Link>
      }
      className="new-order"
      job="orders"
      props={props}
      subtitle="Для покупця, який подзвонив або написав у месенджер: ціни, залишки й знижки — як на сайті."
      title="Нове замовлення"
    >
      <NewOrderForm />
    </AdminPage>
  )
}
