// The «Основне» tab of the products form: facts under the title, photos with optional videos and a variant each,
// one row of price / old price / SKU / stock (the plugin's fields tidied: priceRow, tidy), the stock as loaded
// (inventoryBase, for keepSoldStock), the category slot for phones, VariantsEditor, the AI writer and the description.
// Uses ./extraFields, ./features and lexical; used by ./index.
import type { DefaultDocumentIDType, Field, Where } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

import { compareAtPriceField, skuField } from './extraFields'
import { productContentFeatures } from './features'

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

/** The «Основне» tab's fields; defaultFields are the plugin's own product fields (price, stock, variants). */
export function mainTabFields(defaultFields: Field[]): Field[] {
  return [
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
            description: 'Для відео — його обкладинка: її видно в картках, кошику й соцмережах.',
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
            description: 'Необов’язково: це фото з’явиться, коли покупець обере цей варіант.',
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
    ...priceRow(tidy(defaultFields), {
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
  ]
}
