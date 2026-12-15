// Categories collection: product categories with title, slug, a kind (section / category / brand / collection),
// a parent category (breadcrumbs: Головна / Здоров’я / Фітокомплекси, brands under «Бренди»), image, short description, SEO text, Google title and description (meta, «Згенерувати»), an FAQ
// shown on the category page and an optional own layout (blocks around the product grid, e.g. a brand
// page: story with video, promo photos, other brands); «Типові характеристики» (spec names new products of the
// category start with) and «Не показувати спільні блоки» (only its own FAQ / texts, no «Спільні блоки»);
// «Категорії маркетплейсів» (Google / Prom / Rozetka category of the feeds, inherited by sub-categories; feature
// «feeds»; picker search GET /api/categories/google-taxonomy, lib/feeds/googleTaxonomy.server).
// Admin labels in Ukrainian.
import { revalidateTag } from '@/lib/revalidate'
import {
  MetaDescriptionField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { slugField } from 'payload'
import type { CollectionConfig, Where } from 'payload'

import { allow, can } from '@/access/roles'
import { fail, jsonBody } from '@/lib/api.server'
import { saveOrder, syncMenu } from '@/lib/categories/tree.server'
import { searchTaxonomy, taxonomyPath } from '@/lib/feeds/googleTaxonomy.server'
import { Brands } from '@/blocks/Brands/config'
import { CatalogGrid } from '@/blocks/CatalogGrid/config'
import { ImageText } from '@/blocks/ImageText/config'
import { ProductList } from '@/blocks/ProductList/config'
import { PromoGrid } from '@/blocks/PromoGrid/config'
import { RichTextBlock } from '@/blocks/RichTextBlock/config'
import { Stats } from '@/blocks/Stats/config'
import { Timeline } from '@/blocks/Timeline/config'
import { productFaqField, specTemplateField } from '@/collections/Products/extraFields'
import { noSharedField } from '@/collections/SharedContent'
import { BeforeAfter } from '@/blocks/BeforeAfter/config'
import { Comparison } from '@/blocks/Comparison/config'
import { ImageFeatures } from '@/blocks/ImageFeatures/config'
import { Invite } from '@/blocks/Invite/config'
import { LeadForm } from '@/blocks/LeadForm/config'
import { OfferHero } from '@/blocks/OfferHero/config'
import { SelfCheck } from '@/blocks/SelfCheck/config'
import { SavingsCalc } from '@/blocks/SavingsCalc/config'
import { Formats } from '@/blocks/Formats/config'
import { Ladder } from '@/blocks/Ladder/config'
import { Mentor } from '@/blocks/Mentor/config'
import { FitCheck } from '@/blocks/FitCheck/config'
import { shopSlugify } from '@/lib/slug'
import { categoryHistory } from '@/lib/changeLog.server'
import { indexNowHook } from '@/lib/indexNow.server'
import { withBlockTitles } from '@/lib/admin/blockTitles'
import { refreshAllProductPages } from '@/lib/productPages.server'

/** A category changed: the menu (and its cached pictures) is built again on the next page (scripts skip it). */
function dropMenuCache({ req }: { req: { context: Record<string, unknown> } }) {
  if (req.context.disableRevalidate) return
  try {
    revalidateTag('global_header', { expire: 0 })
  } catch {
    // Outside Next (scripts): nothing cached to drop
  }
}

export const CATEGORY_KINDS = [
  { value: 'section', label: 'Розділ (верхнє меню)' },
  { value: 'category', label: 'Категорія' },
  { value: 'brand', label: 'Бренд' },
  { value: 'collection', label: 'Добірка (не в меню)' },
]

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: 'Категорія',
    plural: 'Категорії',
  },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: () => true,
    update: allow('content'),
  },
  admin: {
    useAsTitle: 'title',
    group: 'Контент',
    defaultColumns: ['title', 'kind', 'parent', 'slug'],
    // The table is the second view of «Категорії й бренди»: a switch back to the tree above it
    components: {
      beforeList: ['@/components/admin/CategoryViewSwitch#CategoryViewSwitch'],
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
  },
  // The header menu takes its dropdowns from the tree, and its pictures are cached with the Header global's tag
  // Every change also goes to the category's «Історія» (lib/changeLog.server)
  hooks: {
    beforeChange: [categoryHistory.beforeChange],
    // Product pages show the category crumb and the brand (lib/productPages.server)
    afterChange: [dropMenuCache, categoryHistory.afterChange, indexNowHook, refreshAllProductPages],
    afterDelete: [dropMenuCache, refreshAllProductPages],
  },
  // The «Категорії й бренди» page (components/admin/CategoryTree): order by drag, the header menu after the tree
  endpoints: [
    {
      path: '/tree/order',
      method: 'post',
      handler: async (req) => {
        if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
        const b = await jsonBody<{ parent: number | null; ids: number[] }>(req)
        const ids = Array.isArray(b.ids)
          ? b.ids
              .map(Number)
              .filter((n) => Number.isInteger(n) && n > 0)
              .slice(0, 500)
          : []
        const parent = b.parent == null ? null : Number(b.parent)
        try {
          return Response.json({ ok: true, ...(await saveOrder(req.payload, parent, ids)) })
        } catch (e) {
          return fail((e as Error).message)
        }
      },
    },
    {
      path: '/tree/sync-menu',
      method: 'post',
      handler: async (req) => {
        if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
        return Response.json({ ok: true, ...(await syncMenu(req.payload)) })
      },
    },
    {
      // The Google category picker: ?q=words (or an id) → matches; ?id=N → that entry's path
      path: '/google-taxonomy',
      method: 'get',
      handler: async (req) => {
        if (!can(req.user, 'content')) return fail('Лише для контент-менеджера чи власника', 403)
        const url = new URL(req.url ?? '', 'http://x')
        const id = Number(url.searchParams.get('id'))
        if (id) return Response.json({ path: taxonomyPath(id) })
        return Response.json({
          results: searchTaxonomy((url.searchParams.get('q') ?? '').slice(0, 80)),
        })
      },
    },
  ],
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Назва',
      required: true,
    },
    slugField({
      position: undefined,
      slugify: shopSlugify('categories'),
    }),
    // «Переїзд» (lib/migration): the old shop's id of this category or brand, so a second import finds it
    { name: 'importKey', type: 'text', index: true, admin: { hidden: true } },
    {
      name: 'kind',
      type: 'select',
      label: 'Тип',
      defaultValue: 'category',
      options: CATEGORY_KINDS,
      admin: {
        position: 'sidebar',
        description:
          'Розділ — пункт верхнього меню. Категорія — всередині розділу. Бренд — сторінка /brands/… і фільтр «Бренд». Добірка — набір товарів поза меню (хіти, лендинг) для блоків на головній і посилань.',
      },
    },
    {
      name: 'parent',
      type: 'relationship',
      label: 'Розділ',
      relationTo: 'categories',
      // Only a category lives inside a section (sections, brands and collections are top level)
      filterOptions: ({ id }): Where =>
        id
          ? { and: [{ kind: { equals: 'section' } }, { id: { not_equals: id } }] }
          : { kind: { equals: 'section' } },
      admin: {
        position: 'sidebar',
        condition: (data) => (data?.kind ?? 'category') === 'category',
        components: { Cell: '@/components/admin/RelationCell#RelationCell' },
        description:
          'Напр. «Фітокомплекси» → «Здоров’я»: від нього хлібні крихти й чипи на сторінці. Порядок — перетягуванням у «Категорії й бренди».',
      },
    },
    {
      name: 'complements',
      type: 'relationship',
      label: 'Доповнюють',
      relationTo: 'categories',
      hasMany: true,
      filterOptions: ({ id }): Where =>
        id
          ? { and: [{ kind: { equals: 'category' } }, { id: { not_equals: id } }] }
          : { kind: { equals: 'category' } },
      admin: {
        position: 'sidebar',
        description:
          'Категорії, з яких підбирати «Часто купують разом» до товарів цієї (напр. протеїни → колаген, шейкери).',
      },
    },
    {
      name: 'sortOrder',
      type: 'number',
      label: 'Порядок',
      admin: {
        position: 'sidebar',
        description: 'Менше — раніше серед сусідніх. Зручніше перетягувати в «Категорії й бренди».',
      },
    },
    {
      name: 'image',
      type: 'upload',
      label: 'Зображення',
      relationTo: 'media',
      admin: { description: 'Для плиток і списків категорій.' },
    },
    {
      name: 'aiIntro',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AiWriters#AiIntroButton' } },
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Короткий опис',
      admin: { description: 'Під заголовком на сторінці категорії.' },
    },
    {
      name: 'seoText',
      type: 'textarea',
      label: 'SEO-текст',
      admin: { description: 'Довший текст під товарами, згорнутий до кількох рядків.' },
    },
    {
      // Google title and description (plugin-seo fields with «Згенерувати», lib/seo/generate.server); empty → the
      // category name and «Короткий опис». The share picture is the category's image
      name: 'meta',
      type: 'group',
      label: 'SEO (як у Google)',
      fields: [
        OverviewField({ titlePath: 'meta.title', descriptionPath: 'meta.description' }),
        MetaTitleField({ hasGenerateFn: true, overrides: { label: 'Заголовок для Google' } }),
        MetaDescriptionField({ hasGenerateFn: true, overrides: { label: 'Опис для Google' } }),
        PreviewField({
          hasGenerateFn: true,
          titlePath: 'meta.title',
          descriptionPath: 'meta.description',
        }),
      ],
    },
    {
      // Marketplace categories for the feeds (lib/feeds.server): empty → the parent category's, so setting a section
      // covers everything under it. Feature «feeds» (hidden when off)
      name: 'marketplaces',
      type: 'group',
      label: 'Категорії маркетплейсів (для фідів)',
      admin: {
        description:
          'Куди віднести товари цієї категорії в Google Merchant, Prom і Rozetka. Порожнє поле — береться з розділу вище, ' +
          'тож досить задати розділи й уточнити окремі категорії.',
      },
      fields: [
        {
          name: 'google',
          type: 'number',
          label: 'Google (google_product_category)',
          admin: { components: { Field: '@/components/admin/GoogleCategoryField' } },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'prom',
              type: 'text',
              label: 'Prom: номер категорії порталу',
              admin: {
                width: '50%',
                description:
                  'portal_category_id з довідника Prom (кабінет → Товари → Імпорт → категорії).',
              },
            },
            {
              name: 'rozetka',
              type: 'text',
              label: 'Rozetka: номер категорії (rz_id)',
              admin: {
                width: '50%',
                description: 'Номер категорії Rozetka, який дає менеджер маркетплейсу.',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'productOrder',
      type: 'relationship',
      label: 'Порядок товарів («Найвідповідніші»)',
      relationTo: 'products',
      hasMany: true,
      admin: {
        isSortable: true,
        description:
          'Перетягніть, щоб задати, які товари показувати першими. Товари категорії, яких тут немає, йдуть після них.',
      },
    },
    {
      name: 'aiFaq',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/AiWriters#AiFaqButton' } },
    },
    {
      ...productFaqField,
      label: 'Варто знати (питання під товарами)',
      admin: {
        ...productFaqField.admin,
        description:
          'Власні питання категорії. Спільні для багатьох категорій — у «Контент → Спільні блоки».',
      },
    },
    specTemplateField,
    noSharedField,
    // Sections hidden in the theme editor's page builder (block ids; RenderBlocks leaves them out)
    { name: 'hiddenSections', type: 'json', admin: { hidden: true } },
    {
      name: 'layout',
      type: 'blocks',
      label: 'Власний вигляд сторінки',
      labels: { singular: 'Блок', plural: 'Блоки' },
      admin: {
        description:
          'Необовʼязково. Блоки над «Товари категорії» показуються над сіткою товарів, решта — під нею. ' +
          'Без блоків сторінка має стандартний вигляд (SEO-текст і «Варто знати» під товарами).',
      },
      blocks: withBlockTitles([
        OfferHero,
        ImageText,
        CatalogGrid,
        PromoGrid,
        Brands,
        RichTextBlock,
        Stats,
        Timeline,
        ProductList,
        BeforeAfter,
        Comparison,
        ImageFeatures,
        Invite,
        LeadForm,
        SelfCheck,
        SavingsCalc,
        Formats,
        Ladder,
        Mentor,
        FitCheck,
      ]),
    },
  ],
}
