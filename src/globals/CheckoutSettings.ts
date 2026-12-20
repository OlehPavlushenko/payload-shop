// CheckoutSettings global («Оформлення замовлення»): what the shop owner sets for the checkout and the thank-you
// page — the free-delivery threshold (read by the whole storefront), the note above the form (e.g. «демо-магазин»), the public offer link, the quick city buttons, which
// carriers and payment types are offered, the Telegram alerts and the managers e-mail list (notify, ./notifyEndpoints, lib/managerEmails.server; keepNotifyLists guards them), the bank details shown after a «Переказ на рахунок» order,
// the dispatch schedule for «Отримаєте завтра» (delivery), «Оплата частинами» (installments), the «Новинка» badge and
// «Рекомендації» (the cart's «Вам також сподобається» list, «Додати до замовлення» on the checkout; lib/recommendations.server). Read by
// the checkout page (app/(app)/checkout) and the thank-you page through getCachedGlobal; admin-only edits, cache
// dropped on save (revalidateGlobal).
// Each tab is its own file in ./checkoutSettings (this file assembles them). Tabs (admin pass 2026-12-14, unnamed
// except «Підписки», so no schema change): Доставка · Оплата · Знижки й бонуси · Підписки · Вітрина · Покупцям
// (SMS, reorder, reviewAsk) · Менеджерам (notify).
import type { GlobalBeforeChangeHook, GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

import { notifyEndpoints } from './notifyEndpoints'
import { revalidateGlobal } from './revalidateGlobal'
import { deliveryTab } from './checkoutSettings/delivery'
import { paymentTab } from './checkoutSettings/payment'
import { discountsTab } from './checkoutSettings/discounts'
import { subscriptionsTab } from './checkoutSettings/subscriptions'
import { storefrontTab } from './checkoutSettings/storefront'
import { buyersTab } from './checkoutSettings/buyers'
import { managersTab } from './checkoutSettings/managers'

// The Telegram chats and the managers' e-mails change only through their own buttons (lib/notify.server,
// lib/managerEmails.server pass context.notifyLists): a settings form opened before them would otherwise write the
// old lists back on «Зберегти».
const keepNotifyLists: GlobalBeforeChangeHook = ({ data, originalDoc, context }) => {
  if (context?.notifyLists || !data?.notify) return data
  const before = (originalDoc?.notify ?? {}) as Record<string, unknown>
  data.notify = {
    ...data.notify,
    telegram: before.telegram,
    emails: before.emails,
    emailPending: before.emailPending,
  }
  return data
}

export const CheckoutSettings: GlobalConfig = {
  slug: 'checkout-settings',
  label: 'Оформлення замовлення',
  access: { read: () => true, update: adminOnly },
  admin: { group: 'Магазин' },
  hooks: { beforeChange: [keepNotifyLists], afterChange: [revalidateGlobal] },
  endpoints: notifyEndpoints,
  fields: [
    {
      type: 'tabs',
      tabs: [
        deliveryTab,
        paymentTab,
        discountsTab,
        subscriptionsTab,
        storefrontTab,
        buyersTab,
        managersTab,
      ],
    },
  ],
}
