// Products collection override for plugin-ecommerce, laid out for a shop manager (admin labels in Ukrainian):
// - «Основне»: «Коротко під назвою» + «Обʼєм / фасування» (components/admin/ProductFacts over landing.*), description, photos (compact rows with thumbnails, GalleryRowLabel; «Завантажити кілька» —
//   GalleryBulkUpload; a row may carry a video, its image is then the cover), one row of price, old price, SKU
//   and stock (priceRow; prices typed in hryvnias — components/admin/HryvniaField)
//   and «Варіанти» (components/admin/VariantsEditor: options + a table of combinations; the plugin's own variant
//   fields stay in the data but are hidden from the form);
// - «Блоки сторінки» (the landing + «Без загальних текстів», collections/SharedContent), «Характеристики» (name / value rows, prefilled for a new product from its
//   category's «Типові характеристики» — prefillSpecs, lib/productHooks.server), «Питання» (FAQ), «Google і соцмережі» (SEO; SeoHint on top says what empty fields mean);
// - «Знижки й рекомендації»: «Більше — вигідніше», «Підписка» (app subscriptions), catalogue filters, similar products, extra page blocks;
// - sidebar: «Статус» with «Готовність» (components/admin/ProductStatus), «Бренд» / «Категорії» / «Підбірки» (components/admin/CategoryPicker over `categories`), slug, rating (from reviews; empty while the app «Відгуки» is off).
// The list: the manager's work table (components/admin/ProductsList: tabs by stock / drafts / photos, search by name or
// SKU, price and stock edited in the row, bulk price ±% and publish). Endpoints: the variants table (./variantsEndpoint),
// the list's quick changes (./endpoints); the «Основне» tab is ./mainTab.
import {
  filterFields,
  gtinField,
  landingField,
  productFaqField,
  specsField,
  subscriptionField,
  volumeField,
} from './extraFields'
import { noSharedField } from '@/collections/SharedContent'
import { variantEndpoints } from './variantsEndpoint'
import { productEndpoints } from './endpoints'
import { featureOn } from '@/lib/features'
import type { FieldHook } from 'payload'

// The app «Відгуки» off: the rating reads as empty everywhere (cards, filters, compare, JSON-LD), and a save that
// comes back with the emptied value keeps the stored one, so turning the app on again brings the stars back
const ratingHooks: { afterRead: FieldHook[]; beforeChange: FieldHook[] } = {
  afterRead: [({ value }) => (featureOn('reviews') ? value : null)],
  beforeChange: [
    ({ value, previousValue }) => (!featureOn('reviews') && value == null ? previousValue : value),
  ],
}
import { CallToAction } from '@/blocks/CallToAction/config'
import { Content } from '@/blocks/Content/config'
import { MediaBlock } from '@/blocks/MediaBlock/config'
import { slugField } from 'payload'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { CollectionOverride } from '@payloadcms/plugin-ecommerce/types'
import { MetaDescriptionField, MetaImageField, MetaTitleField } from '@payloadcms/plugin-seo/fields'
import { productWatchHook } from '@/lib/productWatch.server'
import { BeforeAfter } from '@/blocks/BeforeAfter/config'
import { shopSlugify, slugAddressLabel } from '@/lib/slug'

import { mainTabFields } from './mainTab'
import { productHistory } from '@/lib/catalogHistory.server'
import { indexNowHook } from '@/lib/indexNow.server'
import { merchantDeleteHook, merchantHook } from '@/lib/merchant/sync.server'
import {
  dropOwnVariants,
  keepSoldStock,
  prefillSpecs,
  readyToPublish,
  refreshOwnPage,
} from '@/lib/productHooks.server'
import { withBlockTitles } from '@/lib/admin/blockTitles'
import { mirrorUnpublishedDraft } from '@/lib/drafts.server'

export const ProductsCollection: CollectionOverride = ({ defaultCollection }) => ({
  ...defaultCollection,
  labels: {
    singular: 'Товар',
    plural: 'Товари',
  },
  endpoints: [
    ...(Array.isArray(defaultCollection.endpoints) ? defaultCollection.endpoints : []),
    ...productEndpoints,
    ...variantEndpoints,
  ],
  // «Версії»: every save keeps a full copy (orders' stock changes, reviews' rating recount and imports too), and the
  // plugin's default was 100 per product, kept forever. The last 20 are enough to see and undo recent edits; Payload
  // drops the oldest on each save.
  versions: {
    ...(typeof defaultCollection.versions === 'object' ? defaultCollection.versions : {}),
    maxPerDoc: 20,
  },
  hooks: {
    ...defaultCollection.hooks,
    beforeValidate: [...(defaultCollection.hooks?.beforeValidate ?? []), readyToPublish],
    beforeChange: [
      ...(defaultCollection.hooks?.beforeChange ?? []),
      prefillSpecs,
      keepSoldStock,
      productHistory.beforeChange,
    ],
    // «Повідомити в Telegram»: back in stock / cheaper (lib/productWatch.server)
    // … and to Google Merchant Center when that app is connected (lib/merchant)
    // … and its cached page (lib/productPages.server) is rendered again on the next visit
    afterChange: [
      ...(defaultCollection.hooks?.afterChange ?? []),
      productWatchHook as never,
      productHistory.afterChange,
      indexNowHook,
      merchantHook,
      refreshOwnPage,
      // A draft of a product not on the site yet lands in the main row too (the list, search, clean-up read it)
      mirrorUnpublishedDraft,
    ],
    afterDelete: [
      ...(defaultCollection.hooks?.afterDelete ?? []),
      merchantDeleteHook,
      refreshOwnPage,
    ],
    // Its variants go first (the database would only cut their link to it)
    beforeDelete: [...(defaultCollection.hooks?.beforeDelete ?? []), dropOwnVariants],
  },
  admin: {
    ...defaultCollection?.admin,
    defaultColumns: ['gallery', 'title', 'priceInUAH', 'inventory', 'categories', '_status'],
    // 50 rows a page (67 products were 7 pages of 10); the search finds a product by its name or SKU
    pagination: { defaultLimit: 50, limits: [25, 50, 100] },
    listSearchableFields: ['title', 'sku'],
    components: {
      ...defaultCollection?.admin?.components,
      views: {
        ...defaultCollection?.admin?.components?.views,
        // The manager's work table instead of the default list (like the orders' OrdersList)
        list: { Component: '@/components/admin/ProductsList#ProductsList' },
        edit: {
          // One «Історія змін» tab: who changed what (components/admin/ChangeHistory) and from there «Повернути
          // попередній стан →» to Payload's versions view, whose own tab is hidden (the route stays)
          history: {
            Component: '@/components/admin/ChangeHistory#ChangeHistory',
            path: '/history',
            tab: { label: 'Історія змін', href: '/history', order: 250 },
          },
          versions: { tab: { condition: () => false } },
        },
      },
      // «Опублікувати» / «Опублікувати зміни» / «Усе вже на сайті»; saves the variants table first
      edit: {
        ...defaultCollection?.admin?.components?.edit,
        PublishButton: '@/components/admin/ProductPublish#ProductPublish',
      },
    },
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'products',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'products',
        req,
      }),
    useAsTitle: 'title',
  },
  defaultPopulate: {
    ...defaultCollection?.defaultPopulate,
    title: true,
    slug: true,
    variantOptions: true,
    variants: true,
    enableVariants: true,
    gallery: true,
    priceInUAH: true,
    compareAtPriceInUAH: true,
    form: true,
    purpose: true,
    features: true,
    inventory: true,
    volume: true,
    subscription: true,
    ratingAvg: true,
    ratingCount: true,
    meta: true,
  },
  fields: [
    { name: 'title', type: 'text', label: 'Назва', required: true, index: true },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Основне',
          fields: mainTabFields(defaultCollection.fields),
        },
        {
          label: 'Блоки сторінки',
          // «Без загальних текстів» belongs with the page's blocks (the same top-level column, only shown here)
          fields: [
            landingField,
            {
              ...noSharedField,
              admin: {
                description: noSharedField.admin.description,
                // the last field of the tab: room before the sidebar that follows it on a phone
                className: 'product-no-shared',
              },
            },
          ],
        },
        {
          label: 'Характеристики',
          fields: [specsField],
        },
        {
          label: 'Питання',
          fields: [
            {
              name: 'aiFaq',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/AiWriters#AiFaqButton' } },
            },
            productFaqField,
          ],
        },
        {
          name: 'meta',
          label: 'Google і соцмережі',
          fields: [
            // what empty fields mean (instead of the plugin's overview with red «Відсутнє»)
            {
              name: 'seoHint',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/SeoHint#SeoHint' } },
            },
            MetaTitleField({
              hasGenerateFn: true,
              overrides: { label: 'Заголовок для Google' },
            }),
            MetaImageField({
              relationTo: 'media',
              // The product's photos as tiles instead of the plugin's file table (components/admin/SocialImage)
              overrides: {
                label: 'Картинка для соцмереж',
                admin: {
                  components: { Field: '@/components/admin/SocialImage#SocialImage' },
                },
              },
            }),

            MetaDescriptionField({ hasGenerateFn: true, overrides: { label: 'Опис для Google' } }),
            {
              name: 'shoppingTitle',
              type: 'text',
              label: 'Назва для реклами в Google і Facebook',
              admin: {
                // «Згенерувати» + a length badge (components/admin/ShoppingTitle, lib/shoppingTitle)
                components: { Field: '@/components/admin/ShoppingTitle#ShoppingTitle' },
                description:
                  'Так товар підпишуть у рекламі й «Покупках» Google та в каталозі Facebook: бренд + що це + головна властивість + обʼєм, до 150 знаків, без «знижка» й «безкоштовна доставка». Порожньо — зберемо самі з бренду, назви й обʼєму.',
              },
            },
            gtinField({
              description:
                'Цифри під смужками на упаковці. За ними Google впізнає товар і частіше показує його в «Покупках». Немає на упаковці — лишіть порожнім. У товару з варіантами штрихкод вписують у таблиці варіантів.',
            }),
            // the title / description the page really sends, fallbacks included (not the plugin's address-only box)
            {
              name: 'seoPreview',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/SeoPreview#SeoPreview' } },
            },
          ],
        },
        {
          label: 'Знижки й рекомендації',
          fields: [
            volumeField,
            subscriptionField,
            filterFields,
            {
              name: 'relatedProducts',
              type: 'relationship',
              label: 'Схожі товари',
              admin: {
                description:
                  'Показуються внизу сторінки товару. Порожньо — підбираються з тієї ж категорії.',
              },
              filterOptions: ({ id }) => {
                if (id) {
                  return {
                    id: {
                      not_in: [id],
                    },
                  }
                }

                // ID comes back as undefined during seeding so we need to handle that case
                return {
                  id: {
                    exists: true,
                  },
                }
              },
              hasMany: true,
              relationTo: 'products',
            },
            {
              name: 'boughtTogether',
              type: 'relationship',
              label: 'Купують разом',
              admin: {
                description:
                  'Ручна пара для блоку «Часто купують разом» (до 4, порядок — як тут). Порожньо — рахуємо із замовлень.',
              },
              filterOptions: ({ id }) => (id ? { id: { not_in: [id] } } : { id: { exists: true } }),
              hasMany: true,
              maxRows: 4,
              relationTo: 'products',
            },
            {
              name: 'noSetDiscount',
              type: 'checkbox',
              label: 'Без знижки за комплект',
              admin: {
                description:
                  'Товар показується в «Купують разом», але знижка за комплект на нього не діє (напр. мала націнка або товар постачальника).',
              },
            },
            {
              name: 'setPieces',
              type: 'number',
              label: 'Скільки товарів у цьому готовому наборі',
              min: 1,
              max: 50,
              admin: {
                description:
                  'Для готових наборів: стільки позицій рахує знижка «більше позицій — більша знижка» (набір-конструктор із галочкою «Рахувати весь кошик»). Порожньо — звичайний товар, одна позиція.',
              },
            },
            {
              name: 'layout',
              type: 'blocks',
              label: 'Додаткові блоки на сторінці товару',
              labels: { singular: 'Блок', plural: 'Блоки' },
              admin: { description: 'Необов’язково: банер, текст чи медіа під описом товару.' },
              blocks: withBlockTitles([CallToAction, Content, MediaBlock, BeforeAfter]),
            },
          ],
        },
      ],
    },
    // «Статус»: on the site or a draft, autosave line, «Сховати з сайту», «Готовність» (no data; components/admin/ProductStatus)
    {
      name: 'productStatus',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/components/admin/ProductStatus#ProductStatus' },
      },
    },
    {
      name: 'categories',
      type: 'relationship',
      label: 'Категорії',
      admin: {
        position: 'sidebar',
        sortOptions: 'title',
        // «Бренд» / «Категорії» / «Підбірки»: three pickers over this one list, by the category's kind
        components: { Field: '@/components/admin/CategoryPicker#CategoryPicker' },
      },
      hasMany: true,
      relationTo: 'categories',
    },
    slugField({ slugify: shopSlugify('products'), overrides: slugAddressLabel }),
    // «Переїзд» (lib/migration): the old shop's id of this product, so a second import updates instead of duplicating
    { name: 'importKey', type: 'text', index: true, admin: { hidden: true } },
    {
      name: 'isNew',
      type: 'checkbox',
      label: 'Новинка',
      admin: {
        position: 'sidebar',
        description:
          'Бейдж «Новинка» на картці. Також ставиться сам для товарів, доданих за останні дні (Оформлення замовлення → «Новинка»).',
      },
    },
    {
      type: 'row',
      admin: { position: 'sidebar', condition: (data) => (data?.ratingCount ?? 0) > 0 },
      fields: [
        {
          name: 'ratingAvg',
          type: 'number',
          label: 'Оцінка',
          hooks: ratingHooks,
          admin: { readOnly: true, hidden: true },
        },
        {
          name: 'ratingCount',
          type: 'number',
          label: 'Відгуків',
          hooks: ratingHooks,
          admin: { readOnly: true, hidden: true },
        },
        // «★ 4,8 · 4 відгуки» linking to the product's reviews (no column: a ui field)
        {
          name: 'ratingLine',
          type: 'ui',
          admin: { components: { Field: '@/components/admin/ProductRating#ProductRating' } },
        },
      ],
    },
  ],
})
