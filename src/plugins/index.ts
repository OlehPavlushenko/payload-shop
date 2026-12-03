// Payload plugins: redirects, import/export (CSV), SEO, form builder and ecommerce (products, carts, orders with the checkout's fields from
// collections/Orders/checkoutFields; prices in UAH, see src/lib/currency).
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { Plugin } from 'payload'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'

import { stripeAdapter } from '@payloadcms/plugin-ecommerce/payments/stripe'

import { Page, Product } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import { formSubmissionNotify } from '@/lib/formNotify.server'
import { ProductsCollection } from '@/collections/Products'
import { compareAtPriceField, skuField } from '@/collections/Products/extraFields'
import { adminOrPublishedStatus } from '@/access/adminOrPublishedStatus'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { customerOnlyFieldAccess } from '@/access/customerOnlyFieldAccess'
import { isAdmin } from '@/access/isAdmin'
import { isDocumentOwner } from '@/access/isDocumentOwner'
import { ordersOverride } from '@/collections/Orders/checkoutFields'
import { supportedCountries } from '@/lib/countries'
import { currenciesConfig } from '@/lib/currency'
import { variantWatchHook } from '@/lib/productWatch.server'

const siteName = process.env.SITE_NAME || 'Магазин'

const generateTitle: GenerateTitle<Product | Page> = ({ doc }) => {
  return doc?.title ? `${doc.title} | ${siteName}` : siteName
}

const generateURL: GenerateURL<Product | Page> = ({ doc }) => {
  const url = getServerSideURL()

  return doc?.slug ? `${url}/${doc.slug}` : url
}

export const plugins: Plugin[] = [
  // Redirects a manager adds in the admin («Переадресації»: from an old address to a page, product, post or URL);
  // applied by src/proxy.ts. Shopify's own paths are in redirects.ts.
  redirectsPlugin({
    collections: ['pages', 'products', 'posts'],
    overrides: {
      labels: { singular: 'Переадресація', plural: 'Переадресації' },
      admin: {
        description: 'Старі адреси, які мають вести на нові (напр. після переїзду з іншого сайту).',
      },
    },
    redirectTypes: ['301', '302'],
  }),
  seoPlugin({
    generateTitle,
    generateURL,
  }),
  formBuilderPlugin({
    fields: {
      payment: false,
    },
    formSubmissionOverrides: {
      access: {
        delete: isAdmin,
        read: isAdmin,
        update: isAdmin,
      },
      admin: {
        group: 'Контент',
      },
      // Managers hear of every message in Telegram (lib/formNotify.server)
      hooks: { afterChange: [formSubmissionNotify] },
    },
    formOverrides: {
      access: {
        delete: isAdmin,
        read: isAdmin,
        update: isAdmin,
        create: isAdmin,
      },
      admin: {
        group: 'Контент',
      },
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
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
        fields: [
          ...ordersOverride(defaultCollection).fields,
          {
            name: 'accessToken',
            type: 'text',
            unique: true,
            index: true,
            // The buyer's secret for the order page and Telegram links: not for the manager's eyes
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
    payments: {
      paymentMethods: [
        stripeAdapter({
          secretKey: process.env.STRIPE_SECRET_KEY!,
          publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
          webhookSecret: process.env.STRIPE_WEBHOOKS_SIGNING_SECRET!,
        }),
      ],
    },
    products: {
      productsCollectionOverride: ProductsCollection,
      variants: {
        // A colour for the filters' swatches on each option (lib/variantFacets guesses it from the label otherwise)
        variantOptionsCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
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
        // Old (compare-at) price and SKU on each variant, like Shopify.
        variantsCollectionOverride: ({ defaultCollection }) => ({
          ...defaultCollection,
          fields: [...defaultCollection.fields, compareAtPriceField(), skuField],
          // A variant back in stock tells the product's «Повідомити в Telegram» watchers (lib/productWatch.server)
          hooks: {
            ...defaultCollection.hooks,
            afterChange: [...(defaultCollection.hooks?.afterChange ?? []), variantWatchHook],
          },
        }),
      },
    },
  }),
  // CSV / JSON export and import from the list views (products, categories, orders, subscribers, discounts),
  // run at once — no jobs queue on a small VPS. Last: products and orders exist only after the ecommerce plugin.
  importExportPlugin({
    collections: (['products', 'categories', 'orders', 'subscribers', 'discounts'] as const).map(
      (slug) => ({
        slug,
        export: { slug, disableJobsQueue: true },
        import: { slug, disableJobsQueue: true },
      }),
    ),
  }),
]
