// Discounts collection («Знижки», docs/DISCOUNTS.md §2): one model for promo codes and automatic discounts —
// how it switches on (a code or automatically), what it applies to (the whole order, all products, chosen products,
// categories or brands, with exclusions and «not on sale items»), what it gives (percent, a sum per item or for
// all, a fixed price, «buy X get Y», «every N-th item −P%», a gift, free shipping), the conditions (minimum
// sum / quantity of eligible goods, dates, total and per-customer limits, first order / logged-in buyers, a
// personal e-mail) and which classes it combines with (product / order / shipping) plus a priority. The engine
// (lib/discounts/engine) picks the best set for the buyer; the checkout (lib/checkout/placeOrder) re-checks
// everything and counts usage (timesUsed). For an automatic discount the code is just its internal name.
// Shoppers can't list discounts; the storefront prices carts through /next/cart/price. Imported from Shopify.
// Admin (docs/DISCOUNTS.md §6): a template first (Знижка на товари / на замовлення / Купи X — отримай Y / Другий
// товар −P% / Подарунок / Безкоштовна доставка — a virtual field read from «Що дає» and «На що діє», and on save it
// sets them; components/admin/Discounts/TemplatePicker), then only that template's fields; the live summary in the
// sidebar (Summary); tabs «Коди» (one-off codes generator + CSV, CodesPanel), «Перевірка» (warnings and «Перевірити на
// кошику», CheckPanel) and «Результати» (uses, revenue, cost, average order, new buyers; StatsPanel and the list's
// StatsCell) through lib/discounts/adminEndpoints. Changes are kept as versions («Журнал змін»).
// Admin pass 2026-12-14: «Де використовується» (the wheel, popup, quiz, reorder, photo reward — lib/discounts/usedBy.server,
// components/admin/Discounts/UsedBy), the wheel's personal one-off copies apart («Персональні коди з колеса» tab; the
// main list hides them by baseFilter), plain hints, «Один раз на покупця» folded into «Разів на покупця».
// Files: ./template (templates, save checks), ./fields (the «Знижка» tab).
import { revalidateTag } from '@/lib/revalidate'
import { PROMO_BADGES_TAG } from '@/lib/discounts/promoBadges.server'
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'
import { discountAdminEndpoints } from '@/lib/discounts/adminEndpoints'
import { discountUsedBy } from '@/lib/discounts/usedBy.server'
import { discountHistory } from '@/lib/catalogHistory.server'
import { refreshAllProductPages } from '@/lib/productPages.server'
import { discountFields } from './fields'
import { checkFilled, followTemplate } from './template'

function dropBadges({ req }: { req: { context: Record<string, unknown> } }) {
  if (req.context.disableRevalidate) return
  try {
    revalidateTag(PROMO_BADGES_TAG, { expire: 0 })
  } catch {
    // a script: no Next cache here
  }
}

export const Discounts: CollectionConfig = {
  slug: 'discounts',
  labels: { singular: 'Знижка', plural: 'Знижки' },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: allow('content'),
    update: allow('content'),
  },
  admin: {
    group: 'Магазин',
    useAsTitle: 'code',
    defaultColumns: [
      'code',
      'title',
      'usedBy',
      'trigger',
      'type',
      'active',
      'timesUsed',
      'results',
    ],
    // The wheel's personal codes (one per spin, onlyEmail set) stay out of the main list unless asked for (ListTabs)
    baseFilter: ({ req }) => {
      const asked = `${req.searchParams?.toString() ?? ''} ${JSON.stringify(req.query ?? {})}`
      return asked.includes('onlyEmail') ? null : { onlyEmail: { exists: false } }
    },
    // «Історія»: what changed in words (lib/changeLog.server)
    components: {
      beforeListTable: ['@/components/admin/Discounts/UsedBy#ListTabs'],
      views: {
        edit: {
          history: {
            Component: '@/components/admin/ChangeHistory#ChangeHistory',
            path: '/history',
            tab: { label: 'Історія', href: '/history', order: 250 },
          },
        },
      },
    },
  },
  // «Журнал змін»: who changed what and when
  versions: { maxPerDoc: 30 },
  endpoints: [discountUsedBy, ...discountAdminEndpoints],
  hooks: {
    beforeValidate: [followTemplate, checkFilled],
    beforeChange: [discountHistory.beforeChange],
    // The storefront's promo badges (lib/discounts/promoBadges.server) follow the change; outside Next: skipped
    afterChange: [dropBadges, discountHistory.afterChange, refreshAllProductPages],
    afterDelete: [dropBadges, refreshAllProductPages],
  },
  fields: [
    // Sidebar: the live summary, priority, on/off
    {
      name: 'summary',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/components/admin/Discounts/Summary#Summary' },
      },
    },
    {
      name: 'usedBy',
      type: 'ui',
      label: 'Де використовується',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/components/admin/Discounts/UsedBy#UsedByNote',
          Cell: '@/components/admin/Discounts/UsedBy#UsedByCell',
        },
      },
    },
    {
      name: 'priority',
      type: 'number',
      label: 'Що діє першим',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        description:
          'Рідко потрібно. Коли дві знижки дають покупцю однакову вигоду, спрацює та, де число більше.',
      },
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Активна',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    // The list's «Результати» column
    {
      name: 'results',
      type: 'ui',
      label: 'Результати',
      admin: {
        components: {
          Cell: '@/components/admin/Discounts/StatsCell#StatsCell',
          Field: '@/components/admin/Discounts/Empty#Empty',
        },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Знижка',
          fields: discountFields,
        },
        {
          label: 'Коди',
          description: 'Унікальні одноразові коди, що ведуть до цієї знижки (розсилки, партнери).',
          fields: [
            {
              name: 'codesPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/CodesPanel#CodesPanel' },
              },
            },
          ],
        },
        {
          label: 'Перевірка',
          description: 'Попередження й розрахунок на тестовому кошику — так, як порахує сайт.',
          fields: [
            {
              name: 'checkPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/CheckPanel#CheckPanel' },
              },
            },
          ],
        },
        {
          label: 'Результати',
          fields: [
            {
              name: 'statsPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/StatsPanel#StatsPanel' },
              },
            },
          ],
        },
      ],
    },
  ],
}
