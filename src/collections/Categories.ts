// Categories collection: product categories with title, slug, a kind (section / category / brand / collection),
// a parent category (breadcrumbs: Головна / Здоров’я / Фітокомплекси, brands under «Бренди»), image, short description, SEO text, an FAQ
// shown on the category page and an optional own layout (blocks around the product grid, e.g. a brand
// page: story with video, promo photos, other brands); «Типові характеристики» (spec names new products of the
// category start with) and «Не показувати спільні блоки» (only its own FAQ / texts, no «Спільні блоки»).
// Admin labels in Ukrainian.
import { slugField } from 'payload'
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'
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
import { shopSlugify } from '@/lib/slug'

export const CATEGORY_KINDS = [
  { value: 'section', label: 'Розділ (верхнє меню)' },
  { value: 'category', label: 'Категорія' },
  { value: 'brand', label: 'Бренд' },
  { value: 'collection', label: 'Підбірка' },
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
  },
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
    {
      name: 'kind',
      type: 'select',
      label: 'Тип',
      defaultValue: 'category',
      options: CATEGORY_KINDS,
      admin: {
        position: 'sidebar',
        description: 'Бренд — у крихтах «Бренди» і у фільтрі «Бренд»; підбірка (хіти, новинки) — без розділу.',
      },
    },
    {
      name: 'parent',
      type: 'relationship',
      label: 'Батьківська категорія',
      relationTo: 'categories',
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
      admin: {
        position: 'sidebar',
        description: 'Напр. «Фітокомплекси» → «Здоров’я». Від неї будуються хлібні крихти.',
      },
    },
    {
      name: 'sortOrder',
      type: 'number',
      label: 'Порядок',
      admin: { position: 'sidebar', description: 'Менше — раніше серед сусідніх категорій.' },
    },
    {
      name: 'image',
      type: 'upload',
      label: 'Зображення',
      relationTo: 'media',
      admin: { description: 'Для плиток і списків категорій.' },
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
    { ...productFaqField, label: 'Варто знати (питання під товарами)', admin: { ...productFaqField.admin, description: 'Власні питання категорії. Спільні для багатьох категорій — у «Контент → Спільні блоки».' } },
    specTemplateField,
    noSharedField,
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
      blocks: [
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
      ],
    },
  ],
}
