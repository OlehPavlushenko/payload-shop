// Products collection override for plugin-ecommerce, laid out for a shop manager (admin labels in Ukrainian):
// - «Основне»: description, photos (compact rows with thumbnails, GalleryRowLabel; «Завантажити кілька» —
//   GalleryBulkUpload; a row may carry a video, its image is then the cover), one row of price, old price, SKU
//   and stock (priceRow)
//   and «Варіанти» (components/admin/VariantsEditor: options + a table of combinations; the plugin's own variant
//   fields stay in the data but are hidden from the form);
// - «Опис для сторінки» (the landing), «Характеристики» (name / value rows, prefilled for a new product from its
//   category's «Типові характеристики» — prefillSpecs), «Питання» (FAQ), «SEO»;
// - «Додатково»: «Більше — вигідніше», «Підписка» (app subscriptions), catalogue filters, similar products, extra page blocks;
// - sidebar: categories, slug, rating (from reviews; empty while the app «Відгуки» is off), «Не показувати спільні блоки» (collections/SharedContent).
// Endpoints: the variants table (./variantsEndpoint).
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
import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload'
import { variantEndpoints } from './variantsEndpoint'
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
import { slugField, ValidationError, type Field } from 'payload'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { CollectionOverride } from '@payloadcms/plugin-ecommerce/types'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { DefaultDocumentIDType, Where } from 'payload'
import { productWatchHook } from '@/lib/productWatch.server'
import { BeforeAfter } from '@/blocks/BeforeAfter/config'
import { shopSlugify } from '@/lib/slug'
import { mergeStock } from '@/lib/stock'

import { productContentFeatures } from './features'
import { productHistory } from '@/lib/changeLog.server'
import { indexNowHook } from '@/lib/indexNow.server'
import { merchantDeleteHook, merchantHook } from '@/lib/merchant/sync.server'
import { refreshProductPages } from '@/lib/productPages.server'
import { withBlockTitles } from '@/lib/admin/blockTitles'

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
          label: 'Ціна, ₴',
          admin: {
            ...admin,
            condition: undefined,
            description:
              'З варіантами тут найменша ціна («від …») — ставиться сама, коли зберігаєте варіанти.',
            components: {
              ...(admin.components as object),
              Cell: '@/components/admin/PriceCell#PriceCell',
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
 * another). The plugin keeps the price in an unnamed (presentational) group and the stock at the top level, so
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
  const w = (f: Field | undefined, width: string, description?: string) =>
    f
      ? ({
          ...f,
          admin: {
            ...(f as { admin?: object }).admin,
            width,
            ...(description !== undefined ? { description } : {}),
          },
        } as Field)
      : null
  const row = [
    w(pulled.priceInUAH, '25%', 'З варіантами — найменша, ставиться сама.'),
    w(extra.compareAt, '25%', 'Вища за ціну — закреслена, з бейджем знижки.'),
    w(extra.sku, '25%'),
    w(pulled.inventory, '25%', 'Без варіантів; у варіантів — свій.'),
  ].filter((f): f is Field => !!f)
  return [
    ...rest,
    ...(pulled.priceInUAHEnabled ? [pulled.priceInUAHEnabled] : []),
    { type: 'row', fields: row },
  ]
}

/**
 * «Залишок» saved from the form counts as a change to what the form showed (lib/stock mergeStock): an order placed
 * while the product was open is not undone by «Зберегти». inventoryBase is a virtual hidden field — the stock as the
 * form loaded it (filled on read for signed-in staff, never stored).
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

/** The product's cached page (and its old address after a slug change) is rendered again on the next visit. */
type Slugged = { slug?: string | null }
const refreshOwnPage = ({
  doc,
  previousDoc,
  req,
}: {
  doc: Slugged
  previousDoc?: Slugged
  req: { context: Record<string, unknown> }
}) => {
  if (!req.context.disableRevalidate) refreshProductPages([doc?.slug, previousDoc?.slug])
  return doc
}

const keepSoldStock: CollectionBeforeChangeHook = ({ data, operation, originalDoc }) => {
  const base = data.inventoryBase
  delete data.inventoryBase
  if (operation !== 'update' || typeof data.inventory !== 'number' || !originalDoc) return data
  data.inventory = mergeStock(originalDoc.inventory ?? 0, data.inventory, base)
  return data
}

type SpecRow = { name: string; value?: string | null; unit?: string | null; group?: string | null }

/** A new product (or one whose categories change while it has no specs) gets the names from its categories' «Типові характеристики». */
const prefillSpecs: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  if (data.specs?.length) return data
  if (operation === 'update' && originalDoc?.specs?.length) return data
  const ids = ((data.categories ?? []) as (number | { id: number })[])
    .map((c) => (typeof c === 'object' ? c.id : c))
    .filter(Boolean)
  if (!ids.length) return data
  const { docs } = await req.payload.find({
    collection: 'categories',
    overrideAccess: true,
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    select: { specTemplate: true },
    req,
  })
  const rows: SpecRow[] = []
  for (const c of docs)
    for (const t of c.specTemplate ?? [])
      if (!rows.some((r) => r.name === t.name))
        rows.push({ name: t.name, value: null, unit: t.unit ?? null, group: t.group ?? null })
  return rows.length ? { ...data, specs: rows } : data
}

// Publishing from the admin needs a price (or variants), a category and a photo — a product went live at 0 ₴ with
// none of them. Drafts save as they are; scripts (no signed-in user: imports) aren't checked.
const readyToPublish: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!req.user || !data || data._status !== 'published') return data
  const v = { ...originalDoc, ...data } as Record<string, unknown>
  const errors: { path: string; message: string; label: string }[] = []
  if (!v.enableVariants && !(Number(v.priceInUAH) > 0))
    errors.push({
      path: 'priceInUAH',
      label: 'Ціна',
      message: 'Вкажіть ціну (або додайте варіанти) — без ціни товар не можна опублікувати',
    })
  if (!Array.isArray(v.categories) || !v.categories.length)
    errors.push({
      path: 'categories',
      label: 'Категорії',
      message: 'Оберіть хоча б одну категорію',
    })
  if (!Array.isArray(v.gallery) || !v.gallery.length)
    errors.push({ path: 'gallery', label: 'Фото', message: 'Додайте хоча б одне фото' })
  if (errors.length) throw new ValidationError({ collection: 'products', errors }, req.t)
  return data
}

export const ProductsCollection: CollectionOverride = ({ defaultCollection }) => ({
  ...defaultCollection,
  labels: {
    singular: 'Товар',
    plural: 'Товари',
  },
  endpoints: [
    ...(Array.isArray(defaultCollection.endpoints) ? defaultCollection.endpoints : []),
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
    ],
    afterDelete: [
      ...(defaultCollection.hooks?.afterDelete ?? []),
      merchantDeleteHook,
      refreshOwnPage,
    ],
  },
  admin: {
    ...defaultCollection?.admin,
    defaultColumns: ['gallery', 'title', 'priceInUAH', 'inventory', 'categories', '_status'],
    components: {
      ...defaultCollection?.admin?.components,
      views: {
        edit: {
          // «Історія» beside «Версії»: who changed what on the shop (components/admin/ChangeHistory)
          history: {
            Component: '@/components/admin/ChangeHistory#ChangeHistory',
            path: '/history',
            tab: { label: 'Історія', href: '/history', order: 250 },
          },
        },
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
            {
              name: 'aiDescription',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/AiWriters#AiDescription' } },
            },
            {
              name: 'description',
              type: 'richText',
              label: 'Опис',
              editor: lexicalEditor({
                features: ({ rootFeatures }) => productContentFeatures(rootFeatures),
              }),
              required: false,
            },
            {
              name: 'gallery',
              type: 'array',
              label: 'Фото',
              labels: { singular: 'Фото', plural: 'Фото' },
              minRows: 1,
              admin: {
                initCollapsed: true,
                description: 'Перше фото — головне. Перетягніть рядки, щоб змінити порядок.',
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
                      'MP4 або WebM до 50 МБ, вертикальне або квадратне, до 30 с. На сторінці товару грає без звуку по колу (звук — кнопкою); у картках і кошику — обкладинка.',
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
            {
              name: 'variantsEditor',
              type: 'ui',
              admin: { components: { Field: '@/components/admin/VariantsEditor#VariantsEditor' } },
            },
          ],
        },
        {
          label: 'Опис для сторінки',
          fields: [landingField],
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
          label: 'SEO',
          fields: [
            OverviewField({
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
              imagePath: 'meta.image',
            }),
            MetaTitleField({
              hasGenerateFn: true,
              overrides: { label: 'Заголовок для Google' },
            }),
            MetaImageField({
              relationTo: 'media',
              overrides: { label: 'Картинка для соцмереж' },
            }),

            MetaDescriptionField({ hasGenerateFn: true, overrides: { label: 'Опис для Google' } }),
            {
              name: 'shoppingTitle',
              type: 'text',
              label: 'Назва для Google Shopping',
              admin: {
                description:
                  'Для фіда Google Merchant і Meta: бренд + що це + головна властивість + обʼєм, до 150 символів, без «знижка» й «безкоштовна доставка». Порожнє — зберемо автоматично з бренду, назви, підзаголовка й обʼєму.',
              },
            },
            PreviewField({
              // if the `generateUrl` function is configured
              hasGenerateFn: true,

              // field paths to match the target field for data
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
        {
          label: 'Додатково',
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
    {
      name: 'categories',
      type: 'relationship',
      label: 'Категорії',
      admin: {
        position: 'sidebar',
        sortOptions: 'title',
      },
      hasMany: true,
      relationTo: 'categories',
    },
    slugField({ slugify: shopSlugify('products') }),
    noSharedField,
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
          admin: { readOnly: true, width: '50%', description: 'З відгуків.' },
        },
        {
          name: 'ratingCount',
          type: 'number',
          label: 'Відгуків',
          hooks: ratingHooks,
          admin: { readOnly: true, width: '50%' },
        },
      ],
    },
  ],
})
