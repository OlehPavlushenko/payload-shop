// Categories collection: product categories with title, slug, image, short description, SEO text, an FAQ
// shown on the category page and an optional own layout (blocks around the product grid, e.g. a brand
// page: story with video, promo photos, other brands). Admin labels in Ukrainian.
import { slugField } from 'payload'
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { Brands } from '@/blocks/Brands/config'
import { CatalogGrid } from '@/blocks/CatalogGrid/config'
import { ImageText } from '@/blocks/ImageText/config'
import { ProductList } from '@/blocks/ProductList/config'
import { PromoGrid } from '@/blocks/PromoGrid/config'
import { RichTextBlock } from '@/blocks/RichTextBlock/config'
import { Stats } from '@/blocks/Stats/config'
import { Timeline } from '@/blocks/Timeline/config'
import { productFaqField } from '@/collections/Products/extraFields'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: 'Категорія',
    plural: 'Категорії',
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: () => true,
    update: adminOnly,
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
    }),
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
    { ...productFaqField, label: 'Варто знати (питання під товарами)' },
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
      blocks: [ImageText, CatalogGrid, PromoGrid, Brands, RichTextBlock, Stats, Timeline, ProductList],
    },
  ],
}
