// Categories collection: product categories with title, slug, image, short description, SEO text and an FAQ
// shown on the category page (admin labels in Ukrainian).
import { slugField } from 'payload'
import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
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
  ],
}
