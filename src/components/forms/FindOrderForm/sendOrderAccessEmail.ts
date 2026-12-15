// Server action: finds a guest order by its number (№1014, as the buyer knows it) + e-mail and emails a link with
// its access token; always answers «sent», so it can't be used to probe orders. Payload Local API.
'use server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getServerSideURL } from '@/utilities/getURL'

type SendOrderAccessEmailArgs = {
  email: string
  orderID: string
}

type SendOrderAccessEmailResult = {
  success: boolean
  error?: string
}

export async function sendOrderAccessEmail({
  email,
  orderID,
}: SendOrderAccessEmailArgs): Promise<SendOrderAccessEmailResult> {
  const payload = await getPayload({ config: configPromise })

  try {
    const { docs: orders } = await payload.find({
      collection: 'orders',
      where: {
        and: [
          { orderNumber: { equals: Number(orderID) || -1 } },
          { customerEmail: { equals: email.trim().toLowerCase() } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const order = orders[0]

    if (!order || !order.accessToken) {
      return { success: true }
    }

    const serverURL = getServerSideURL()
    const orderURL = `${serverURL}/orders/${order.id}?email=${encodeURIComponent(email)}&accessToken=${order.accessToken}`

    const emailBody = `
        <h1>Ваше замовлення</h1>
        <p>Перейдіть за посиланням, щоб переглянути деталі замовлення:</p>
        <p><a href="${orderURL}">Переглянути замовлення №${order.orderNumber}</a></p>
        <p>Або скопіюйте це посилання в адресний рядок браузера:</p>
        <p>${orderURL}</p>
        <p>За цим посиланням ви зможете переглянути деталі свого замовлення.</p>
      `

    await payload.sendEmail({
      to: email,
      subject: `Ваше замовлення №${order.orderNumber}`,
      html: emailBody,
    })

    return { success: true }
  } catch (err) {
    payload.logger.error({ msg: 'Failed to send order access email', err })
    return { success: true }
  }
}
