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
// the list's quick changes (./endpoints).
import {
  compareAtPriceField,
  filterFields,
  landingField,
  productFaqField,
  skuField,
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
import { slugField, type Field } from 'payload'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { CollectionOverride } from '@payloadcms/plugin-ecommerce/types'
import { MetaDescriptionField, MetaImageField, MetaTitleField } from '@payloadcms/plugin-seo/fields'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { DefaultDocumentIDType, Where } from 'payload'
import { productWatchHook } from '@/lib/productWatch.server'
import { BeforeAfter } from '@/blocks/BeforeAfter/config'
import { shopSlugify, slugAddressLabel } from '@/lib/slug'

import { productContentFeatures } from './features'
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

/** The plugin's fields, made plain: the price always on, the variant plumbing hidden (VariantsEditor does it). */
function tidy(fields: Field[]): Field[] {
  return fields.map((f): Field => {
    if ('fields' in f && Array.isArray(f.fields)) return { ...f, fields: tidy(f.fields) } as Field
    if (!('name' in f)) return f
    const admin = (f as { admin?: Record<string, unknown> }).admin ?? {}
    switch (f.name) {
      case 'enableVariants':
      case 'variantTypes':
      case 'variants':
        return { ...f, admin: { ...admin, hidden: true } } as Field
      case 'priceInUAHEnabled':
        return { ...f, defaultValue: true, admin: { ...admin, hidden: true } } as Field
      case 'priceInUAH':
        return {
          ...f,
          // Indexed (with the title) for the catalogue's sorts (components/layout/search/sortOptions): at 10k products
          // a page of cards took 170–220 ms while SQLite sorted every row in a temp table (scale test 2026-12-09)
          index: true,
          label: 'Ціна',
          admin: {
            ...admin,
            condition: undefined,
            description:
              'З варіантами тут найменша ціна («від …») — ставиться сама, коли зберігаєте варіанти.',
            components: {
              ...(admin.components as object),
              Cell: '@/components/admin/PriceCell#PriceCell',
              // «912» with ₴, not the plugin's «₴ 912.00»; read-only with variants (the cheapest one's)
              Field: {
                path: '@/components/admin/HryvniaField#HryvniaField',
                clientProps: { lockWithVariants: 'always' },
              },
            },
          },
        } as Field
      case 'inventory':
        return {
          ...f,
          label: 'Залишок, шт.',
          admin: {
            ...admin,
            description: 'Для товару без варіантів (у варіантів — свій залишок у таблиці).',
          },
        } as Field
      default:
        return f
    }
  })
}

/**
 * Price, old price, SKU and stock side by side in one row «Ціна й залишок» (instead of four blocks one under
 * another). A simple product's hints say nothing about variants; with variants the price / old price get their own
 * (HryvniaField variantsDescription) and the top SKU hides (SkuField; each variant has its own). The plugin keeps the price in an unnamed (presentational) group and the stock at the top level, so
 * moving them into a row changes only the form, not the stored data.
 */
function priceRow(fields: Field[], extra: { compareAt: Field; sku: Field }): Field[] {
  const pulled: Record<string, Field> = {}
  const pull = (list: Field[]): Field[] =>
    list.flatMap((f): Field[] => {
      if ('name' in f && ['priceInUAH', 'priceInUAHEnabled', 'inventory'].includes(f.name)) {
        pulled[f.name] = f
        return []
      }
      if (!('name' in f) && 'fields' in f && Array.isArray(f.fields)) {
        const inner = pull(f.fields)
        return inner.length ? [{ ...f, fields: inner } as Field] : []
      }
      return [f]
    })
  const rest = pull(fields)
  type FieldComponent = { path: string; clientProps?: object } | string
  type Admin = Record<string, unknown> & { components?: { Field?: FieldComponent } }
  const w = (f: Field | undefined, width: string, description?: string, withVariants?: string) => {
    if (!f) return null
    const admin = ((f as { admin?: Admin }).admin ?? {}) as Admin
    const field = admin.components?.Field
    const components =
      withVariants && field && typeof field === 'object'
        ? {
            ...admin.components,
            Field: {
              ...field,
              clientProps: { ...field.clientProps, variantsDescription: withVariants },
            },
          }
        : admin.components
    return {
      ...f,
      admin: {
        ...admin,
        width,
        ...(components ? { components } : {}),
        ...(description !== undefined ? { description } : {}),
      },
    } as Field
  }
  const sku = {
    ...extra.sku,
    admin: { components: { Field: '@/components/admin/SkuField#SkuField' } },
  }
  const row = [
    w(pulled.priceInUAH, '25%', '', 'Найменша з варіантів.'),
    w(extra.compareAt, '25%', 'Вища за ціну — закреслена.', 'Своя — у таблиці варіантів.'),
    w(sku as Field, '25%'),
    w(pulled.inventory, '25%', ''),
  ].filter((f): f is Field => !!f)
  return [
    ...rest,
    ...(pulled.priceInUAHEnabled ? [pulled.priceInUAHEnabled] : []),
    { type: 'row', fields: row },
  ]
}

/**
 * «Залишок» saved from the form counts as a change to what the form showed (lib/productHooks.server
 * keepSoldStock): an order placed while the product was open is not undone by «Зберегти». inventoryBase is a
 * virtual hidden field — the stock as the form loaded it (filled on read for signed-in staff, never stored).
 */
const inventoryBaseField: Field = {
  name: 'inventoryBase',
  type: 'number',
  virtual: true,
  admin: { hidden: true, disableBulkEdit: true, disableListColumn: true, disableListFilter: true },
  hooks: {
    afterRead: [
      ({ req, siblingData }) =>
        req.user ? ((siblingData?.inventory as number | null | undefined) ?? 0) : undefined,
    ],
  },
}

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
          fields: [
            // «Коротко під назвою» + «Обʼєм / фасування»: landing.subtitle / landing.volume shown here too
            {
              name: 'productFacts',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/ProductFacts#ProductFacts' } },
            },
            {
              name: 'gallery',
              type: 'array',
              label: 'Фото',
              labels: { singular: 'Фото', plural: 'Фото' },
              minRows: 1,
              admin: {
                initCollapsed: true,
                description: 'Перше фото — головне. Перетягуйте плитки, щоб змінити порядок.',
                components: {
                  // The list column: the main photo as a thumbnail
                  Cell: '@/components/admin/GalleryCell#GalleryCell',
                  RowLabel: '@/components/admin/GalleryRowLabel#GalleryRowLabel',
                  // The description + «Завантажити кілька» (many photos / videos at once → new rows)
                  Description: '@/components/admin/GalleryBulkUpload#GalleryBulkUpload',
                },
              },
              fields: [
                {
                  name: 'image',
                  type: 'upload',
                  label: 'Зображення',
                  relationTo: 'media',
                  required: true,
                  filterOptions: { mimeType: { contains: 'image' } },
                  admin: {
                    description:
                      'Для відео — його обкладинка: її видно в картках, кошику й соцмережах.',
                  },
                },
                {
                  name: 'video',
                  type: 'upload',
                  label: 'Відео (необов’язково)',
                  relationTo: 'media',
                  filterOptions: { mimeType: { contains: 'video' } },
                  admin: {
                    description:
                      'MP4 або WebM до 50 МБ, вертикальне або квадратне, до 30\u00a0с. На сторінці товару грає без звуку по колу (звук — кнопкою); у картках і кошику — обкладинка.',
                  },
                },
                {
                  name: 'variantOption',
                  type: 'relationship',
                  label: 'Показувати для варіанта',
                  relationTo: 'variantOptions',
                  admin: {
                    description:
                      'Необов’язково: це фото з’явиться, коли покупець обере цей варіант.',
                    condition: (data) => {
                      return data?.enableVariants === true && data?.variantTypes?.length > 0
                    },
                  },
                  filterOptions: ({ data }) => {
                    if (data?.enableVariants && data?.variantTypes?.length) {
                      // Each row is a variant type: populated (an object with its id) or the id itself
                      const variantTypeIDs = data.variantTypes.map((item: unknown) => {
                        if (item && typeof item === 'object' && 'id' in item && item.id) {
                          return item.id
                        }
                        return item
                      }) as DefaultDocumentIDType[]

                      if (variantTypeIDs.length === 0)
                        return {
                          variantType: {
                            in: [],
                          },
                        }

                      const query: Where = {
                        variantType: {
                          in: variantTypeIDs,
                        },
                      }

                      return query
                    }

                    return {
                      variantType: {
                        in: [],
                      },
                    }
                  },
                },
              ],
            },
            ...priceRow(tidy(defaultCollection.fields), {
              compareAt: compareAtPriceField(),
              sku: skuField,
            }),
            inventoryBaseField,
            // Phones and tablets: «Бренд / Категорії / Підбірки» show here, right after the price (CategoryPicker/slot)
            {
              name: 'categoriesHere',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/CategoryPicker/slot#CategorySlot' },
              },
            },
            {
              name: 'variantsEditor',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/VariantsEditor#VariantsEditor' } },
            },
            // The text last: photos, price and variants first (a long editor no longer pushes the price screens down)
            {
              name: 'aiDescription',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/AiWriters#AiDescription' } },
            },
            {
              name: 'description',
              type: 'richText',
              label: 'Опис',
              // «Готовність» finds the editor by this class (components/admin/ProductStatus)
              admin: { className: 'product-description-field' },
              editor: lexicalEditor({
                admin: { placeholder: 'Опишіть товар: що це, кому, чим корисний…' },
                features: ({ rootFeatures }) => productContentFeatures(rootFeatures),
              }),
              required: false,
            },
          ],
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
