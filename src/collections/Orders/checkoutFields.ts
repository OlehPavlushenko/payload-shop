// What the storefront checkout (POST /next/checkout, lib/checkout/placeOrder) stores on an order, on top of the
// ecommerce plugin's fields (items, customer, customerEmail, status, amount): the shop's order number, the buyer's
// contacts, delivery (carrier, method, city, branch or courier address, the carrier directory refs for waybills
// later), payment (type, its own status, the WayForPay reference), totals in kopecks (goods, promo code and its
// discount, free delivery) and a snapshot of the lines (title, options, price) so the order reads the same after
// products change; the manager's fields (stage, cancel reason, note, waybill) and panel (components/admin/OrderPanel,
// endpoints ./endpoints). ordersOverride() adds them to the plugin's collection: the tab «Покупець і доставка»
// (./orderDataTab with ./orderMoneyFields), the sidebar fields and the gift group (./orderSidebar), Ukrainian labels,
// list columns and the hooks (history, money, buyer's Telegram / SMS…). Uses Payload field types and lib/checkout/options.
import type { CollectionConfig, Field } from 'payload'

import { ORDER_STAGES } from '@/lib/checkout/options'

import { orderTelegramHook } from '@/lib/buyerTelegram.server'
import { orderSmsHook } from '@/lib/smsOrders.server'
import { orderCancelledHook } from '@/lib/emails.server'
import { orderMoneyHook } from '@/lib/orderMoney.server'
import { subscriptionOrderHook } from '@/lib/subscriptionStart.server'
import { reviewReceivedHook } from '@/lib/reviewAsk.server'
import { SOCIAL_PROOF_TAG } from '@/lib/socialProof.server'
import { RECOMMENDATIONS_TAG } from '@/lib/recommendations.server'
import { revalidateTag } from '@/lib/revalidate'
import { forgetOrderHistory, orderHistory } from '@/lib/orders/orderHistory.server'

import { orderEndpoints } from './endpoints'
import { deliveryTab } from './orderDataTab'
import { giftField, sidebar } from './orderSidebar'

// «Купили N разів за тиждень» (lib/socialProof.server) and «Часто купують разом» (lib/recommendations.server) count
// orders: mark their caches stale when one is placed or changes («max» = the next visitor still gets the old numbers
// at once and they are recounted in the background; expire 0 made that visitor wait for a year of orders to be
// re-read — 3 s at 30 000 orders, after every stage change; scale test 2026-12-09).
// Scripts run outside Next (no cache to drop there): skipped quietly.
const refreshSocialProof = ({
  doc,
  req,
}: {
  doc: unknown
  req: { context: Record<string, unknown> }
}) => {
  if (!req.context.disableRevalidate) {
    try {
      revalidateTag(SOCIAL_PROOF_TAG, 'max')
      revalidateTag(RECOMMENDATIONS_TAG, 'max')
    } catch {
      // outside a Next request
    }
  }
  return doc
}

/** The plugin's orders collection with the checkout's fields. */
export function ordersOverride(c: CollectionConfig): CollectionConfig {
  const fields = c.fields.map((f): Field => {
    // The plugin's «Доставка» tab (its shippingAddress, unused: the checkout fills «Доставка і оплата») goes away;
    // its fields stay hidden in our tab, so the table keeps its columns
    // The plugin's tabs go: its «Товари» list («Товар 01»…) and «Доставка» (shippingAddress, unused) stay in the
    // data but hidden — the panel on top shows the goods with photos; one tab «Усі дані замовлення» stays for the
    // raw fields
    if (f.type === 'tabs') {
      const hidden = f.tabs
        .flatMap((t) => t.fields)
        .map((x) => ({ ...x, admin: { ...x.admin, hidden: true } }) as Field)
      return { ...f, tabs: [{ ...deliveryTab, fields: [...deliveryTab.fields, ...hidden] }] }
    }
    // The plugin's sidebar row «Сума · Валюта»: the panel on top shows the sum
    if (f.type === 'row' && f.fields.some((x) => 'name' in x && x.name === 'amount')) {
      return {
        ...f,
        fields: f.fields.map(
          (x) => ({ ...x, admin: { ...x.admin, readOnly: true, hidden: true } }) as Field,
        ),
      }
    }
    // The plugin's payment records (Stripe): only on the orders that have them
    if ('name' in f && f.name === 'transactions') {
      return {
        ...f,
        admin: {
          ...f.admin,
          condition: (data) => Array.isArray(data?.transactions) && data.transactions.length > 0,
        },
      } as Field
    }
    // The sum, currency and account are the order's facts: read-only (refunds go through the panel) and hidden —
    // the panel on top shows them (grey copies in the sidebar only confused managers, admin pass 5)
    if ('name' in f && ['amount', 'currency', 'customer', 'customerEmail'].includes(f.name)) {
      return {
        ...f,
        access: { ...('access' in f ? f.access : {}), update: () => false },
        admin: { ...f.admin, readOnly: true, hidden: true },
      } as Field
    }
    // The shop's stages instead of the plugin's four (its values kept)
    if ('name' in f && f.name === 'status' && f.type === 'select') {
      // Changed only by the panel's buttons (cancelling returns the stock, a refund moves money)
      // A direct REST update can't change it either (only the panel's endpoints, lib/checkout/stageRules)
      return {
        ...f,
        label: 'Етап',
        access: { ...f.access, update: () => false },
        admin: { ...f.admin, readOnly: true, hidden: true },
        options: ORDER_STAGES.map(({ value, label }) => ({ value, label })),
      }
    }
    return f
  })
  // The manager's panel on top of the order: stage buttons, buyer, waybill (components/admin/OrderPanel)
  const panel: Field = {
    name: 'panel',
    type: 'ui',
    admin: { components: { Field: '@/components/admin/OrderPanel#OrderPanel' } },
  }
  return {
    ...c,
    labels: { singular: 'Замовлення', plural: 'Замовлення' },
    admin: {
      ...c.admin,
      group: 'Магазин',
      useAsTitle: 'orderNumber',
      // The plugin's generic «Замовлення представляють намір клієнта…» above the panel says nothing to a manager
      description: undefined,
      // The manager's work table instead of the default list (components/admin/OrdersList)
      components: {
        ...c.admin?.components,
        views: {
          ...c.admin?.components?.views,
          list: { Component: '@/components/admin/OrdersList#OrdersList' },
        },
      },
      defaultColumns: [
        'orderNumber',
        'createdAt',
        'contact.fullName',
        'amount',
        'status',
        'paymentStatus',
        'delivery.waybill',
        'source.channel',
      ],
    },
    endpoints: [...(Array.isArray(c.endpoints) ? c.endpoints : []), ...orderEndpoints],
    // The subscribed buyer hears of each change in Telegram (lib/buyerTelegram.server); money hooks: a paid certificate
    // is issued, a cancelled order gives back its bonuses and certificate money, «Отримане» makes earned bonuses
    // usable (lib/orderMoney.server)
    hooks: {
      ...c.hooks,
      beforeChange: [
        ...(c.hooks?.beforeChange ?? []),
        reviewReceivedHook as never,
        orderHistory.beforeChange as never,
      ],
      afterChange: [
        ...(c.hooks?.afterChange ?? []),
        // «Хронологія» of the order panel: what changed, who, when (lib/orders/orderHistory.server)
        orderHistory.afterChange as never,
        orderMoneyHook as never,
        orderTelegramHook as never,
        orderSmsHook as never,
        orderCancelledHook as never,
        subscriptionOrderHook as never,
        refreshSocialProof as never,
      ],
      // the order's «Хронологія» rows hold the buyer's name / phone / note: deleted with it
      afterDelete: [...(c.hooks?.afterDelete ?? []), forgetOrderHistory as never],
    },
    fields: [panel, ...fields, giftField, ...sidebar],
  }
}
