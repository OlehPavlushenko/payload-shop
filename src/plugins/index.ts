// Payload plugins: redirects, import/export (CSV), SEO, form builder and ecommerce (products, carts, orders with the checkout's fields from
// collections/Orders/checkoutFields; prices in UAH, see src/lib/currency). Who may change what: access/roles (the
// plugin's own isAdmin = the owner; products and variants = the content job, orders = the orders job).
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { seoPlugin } from '@payloadcms/plugin-seo'
import type { Access, CollectionConfig, Plugin } from 'payload'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'

import { formSubmissionNotify } from '@/lib/formNotify.server'
import { ProductsCollection } from '@/collections/Products'
import { compareAtPriceField, gtinField, skuField } from '@/collections/Products/extraFields'
import { adminOrPublishedStatus } from '@/access/adminOrPublishedStatus'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { customerOnlyFieldAccess } from '@/access/customerOnlyFieldAccess'
import { isAdmin } from '@/access/isAdmin'
import { isDocumentOwner } from '@/access/isDocumentOwner'
import { allow, can } from '@/access/roles'
import { ordersOverride } from '@/collections/Orders/checkoutFields'
import { supportedCountries } from '@/lib/countries'
import { currenciesConfig } from '@/lib/currency'
import { variantWatchHook } from '@/lib/productWatch.server'
import { merchantDeleteHook, merchantHook } from '@/lib/merchant/sync.server'
import { generateDescription, generateTitle, generateURL } from '@/lib/seo/generate.server'
import { variantHistory } from '@/lib/catalogHistory.server'
import { refreshProductOf } from '@/lib/productPages.server'
import { formFieldsLabels } from '@/lib/admin/formLabels'
import { publicLimits } from './publicLimits'

// Products, variants and their option lists: the content job writes (reading stays the plugin's: public / published)
const catalogWrite = {
  create: allow('content'),
  update: allow('content'),
  delete: allow('content'),
}

// Import / export files: the orders job (orders, subscribers) or content (products, categories, discounts) — any staff
// role but the tester; the owner always
const staffFiles: Access = ({ req: { user } }) => can(user, 'orders') || can(user, 'content')

export const plugins: Plugin[] = [
  // Redirects a manager adds in the admin («Переадресації»: from an old address to a page, product, post or URL);
  // applied by src/proxy.ts. Shopify's own paths are in redirects.ts.
  redirectsPlugin({
    collections: ['pages', 'products', 'posts'],
    overrides: {
      labels: { singular: 'Переадресація', plural: 'Переадресації' },
      // The plugin lets any signed-in user (a buyer too) write; only the content job may
      access: { create: allow('content'), update: allow('content'), delete: allow('content') },
      admin: {
        description:
          'Старі адреси, які мають вести на нові (напр. після переїзду з іншого сайту): «/old-page» → сторінка, товар чи стаття.',
        useAsTitle: 'from',
      },
    },
    redirectTypes: ['301', '302'],
    redirectTypeFieldOverride: {
      options: [
        { label: '301 — назавжди (для Google: адреса переїхала)', value: '301' },
        { label: '302 — тимчасово', value: '302' },
      ],
      // No defaultValue: changing a field's default makes the dev push rebuild the table (CLAUDE.md)
    },
  }),
  formBuilderPlugin({
    fields: {
      payment: false,
    },
    formSubmissionOverrides: {
      access: {
        delete: allow('orders'),
        read: allow('orders'),
        update: allow('orders'),
      },
      admin: {
        group: 'Контент',
        defaultColumns: ['summary', 'form', 'createdAt'],
      },
      // Who wrote and what, in the list (a view-only column, nothing in the database)
      fields: ({ defaultFields }) => [
        // Payload's own cell left some forms' names empty on narrow screens
        ...defaultFields.map((field) =>
          'name' in field && field.name === 'form' && field.type === 'relationship'
            ? ({
                ...field,
                admin: {
                  ...field.admin,
                  components: { Cell: '@/components/admin/RelationCell#RelationCell' },
                },
              } as typeof field)
            : field,
        ),
        {
          name: 'summary',
          type: 'ui',
          label: 'Хто й що написав',
          admin: {
            // A column on purpose (plugins/tidyColumns hides the other ui fields)
            disableListColumn: false,
            disableListFilter: true,
            components: {
              Cell: '@/components/admin/FormSummaryCell#FormSummaryCell',
              Field: '@/components/admin/FormSummaryCell#NoField',
            },
          },
        },
      ],
      // Managers hear of every message in Telegram (lib/formNotify.server)
      hooks: { afterChange: [formSubmissionNotify] },
    },
    formOverrides: {
      access: {
        delete: allow('content'),
        read: allow('content'),
        update: allow('content'),
        create: allow('content'),
      },
      admin: {
        group: 'Контент',
      },
      // Readable labels and folded field blocks (lib/admin/formLabels)
      fields: ({ defaultFields }) => {
        return formFieldsLabels(defaultFields).map((field) => {
          if ('name' in field && field.name === 'confirmationMessage') {
            return {
              ...field,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => {
                  return [
                    ...rootFeatures,
                    FixedToolbarFeature(),
                    HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
                  ]
                },
              }),
            }
          }
          return field
        })
      },
    },
  }),
  ecommercePlugin({
    access: {
      adminOnlyFieldAccess,
      adminOrPublishedStatus,
      customerOnlyFieldAccess,
      isAdmin,
      isDocumentOwner,
    },
    addresses: {
      supportedCountries,
    },
    currencies: currenciesConfig,
    customers: {
      slug: 'users',
    },
    orders: {
      ordersCollectionOverride: ({ defaultCollection }) => ({
        ...ordersOverride(defaultCollection),
        // The orders job works with every order; a buyer reads their own (the plugin's isDocumentOwner)
        access: {
          ...defaultCollection.access,
          read: (args) => (can(args.req.user, 'orders') ? true : isDocumentOwner(args)),
          update: allow('orders'),
        },
        // Not in the menu or the admin for roles without the orders job (their list view checks it too)
        admin: {
          ...ordersOverride(defaultCollection).admin,
          hidden: ({ user }) => !can(user, 'orders'),
        },
        // A user's orders, newest first (the users «orders» join runs on every signed-in request): most orders are
        // guests', so SQLite ignored the customer index and walked every order by date — 200 ms at 30 000 orders
        // (scale test 2026-12-09). With the date in the same index it reads just that buyer's rows.
        indexes: [{ fields: ['customer', 'createdAt'] }],
        fields: [
          ...ordersOverride(defaultCollection).fields,
          {
            name: 'accessToken',
            type: 'text',
            unique: true,
            index: true,
            // The buyer's secret for the order page and Telegram links: not for the manager's eyes, never over the API
            // (the server reads it with overrideAccess)
            access: { read: () => false, update: () => false },
            admin: {
              hidden: true,
            },
            hooks: {
              beforeValidate: [
                ({ value, operation }) => {
                  if (operation === 'create' || !value) {
                    return crypto.randomUUID()
                  }
                  return value
                },
              ],
            },
          },
        ],
      }),
    },
    // No payment adapter: cards go through WayForPay (lib/checkout), plus cash on delivery and bank transfer
    payments: { paymentMethods: [] },
    products: {
      productsCollectionOverride: (args) => {
        const c = ProductsCollection(args) as CollectionConfig
        return { ...c, access: { ...c.access, ...catalogWrite } }
      },
      variants: {
        // A colour for the filters' swatches on each option (lib/variantFacets guesses it from the label otherwise)
        variantTypesCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          access: { ...defaultCollection.access, ...catalogWrite },
        }),
        variantOptionsCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          access: { ...defaultCollection.access, ...catalogWrite },
          fields: [
            ...defaultCollection.fields,
            {
              name: 'swatch',
              type: 'text',
              label: 'Колір для фільтра',
              admin: {
                placeholder: '#1d1d1b',
                description:
                  'HEX-колір кружечка (фільтри, сторінка товару, картки). Для змішаних кольорів — два або три через кому: «#8a9ba8,#b7c6d6» (навпіл), «#c0392b,#ffffff,#1d1d1b» (на три частини). Порожньо — за назвою (Чорний, Білий, Синій…).',
              },
            },
          ],
        }),
        // Old (compare-at) price, SKU and barcode on each variant, like Shopify.
        variantsCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          access: { ...defaultCollection.access, ...catalogWrite },
          fields: [...defaultCollection.fields, compareAtPriceField(), skuField, gtinField()],
          // A variant back in stock tells the product's «Повідомити в Telegram» watchers (lib/productWatch.server)
          // and every change goes to its product's «Історія» (lib/changeLog.server)
          hooks: {
            ...defaultCollection.hooks,
            beforeChange: [
              ...(defaultCollection.hooks?.beforeChange ?? []),
              variantHistory.beforeChange,
            ],
            // (and its product's cached page is rendered again: lib/productPages.server)
            afterChange: [
              ...(defaultCollection.hooks?.afterChange ?? []),
              variantWatchHook,
              variantHistory.afterChange,
              merchantHook,
              refreshProductOf(),
            ],
            afterDelete: [
              ...(defaultCollection.hooks?.afterDelete ?? []),
              merchantDeleteHook,
              refreshProductOf(),
            ],
          },
        }),
      },
    },
  }),
  // After the ecommerce plugin: its products must exist when the SEO plugin lists the collections whose
  // «Згенерувати» / preview it serves (else /api/plugin-seo/generate-* answers 403 on products)
  seoPlugin({
    generateTitle,
    generateDescription,
    generateURL,
  }),
  // CSV / JSON export and import from the list views (products, categories, orders, subscribers, discounts),
  // run at once — no jobs queue on a small VPS. Last: products and orders exist only after the ecommerce plugin.
  importExportPlugin({
    // The saved files hold whole tables (orders, subscribers' e-mails): only the owner and the staff who work with
    // those tables, never a signed-in buyer (the plugin's default is «any user»)
    overrideExportCollection: ({ collection }) => ({
      ...collection,
      access: { ...collection.access, read: staffFiles, create: staffFiles, delete: staffFiles },
    }),
    overrideImportCollection: ({ collection }) => ({
      ...collection,
      access: { ...collection.access, read: staffFiles, create: staffFiles, delete: staffFiles },
    }),
    collections: (['products', 'categories', 'orders', 'subscribers', 'discounts'] as const).map(
      (slug) => ({
        slug,
        export: { slug, disableJobsQueue: true },
        import: { slug, disableJobsQueue: true },
      }),
    ),
  }),
  // Limits on public writes through Payload's REST (accounts, site messages, carts)
  publicLimits,
]
