// Carousel block config: products by category or hand-picked, shown as a slider (admin labels in Ukrainian).
import type { Block } from 'payload'

export const Carousel: Block = {
  slug: 'carousel',
  fields: [
    {
      name: 'populateBy',
      type: 'select',
      label: 'Що показувати',
      defaultValue: 'collection',
      options: [
        {
          label: 'За колекцією',
          value: 'collection',
        },
        {
          label: 'Вибрати вручну',
          value: 'selection',
        },
      ],
    },
    {
      name: 'relationTo',
      type: 'select',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'collection',
      },
      defaultValue: 'products',
      label: 'Колекція',
      options: [
        {
          label: 'Товари',
          value: 'products',
        },
      ],
    },
    {
      name: 'categories',
      type: 'relationship',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'collection',
      },
      hasMany: true,
      label: 'Категорії',
      relationTo: 'categories',
    },
    {
      name: 'limit',
      type: 'number',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'collection',
        step: 1,
      },
      defaultValue: 10,
      label: 'Кількість',
    },
    {
      name: 'selectedDocs',
      type: 'relationship',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'selection',
      },
      hasMany: true,
      label: 'Вибрані товари',
      relationTo: ['products'],
    },
    {
      name: 'populatedDocs',
      type: 'relationship',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'collection',
        description: 'Заповнюється автоматично під час читання',
        disabled: true,
      },
      hasMany: true,
      label: 'Знайдені товари',
      relationTo: ['products'],
    },
    {
      name: 'populatedDocsTotal',
      type: 'number',
      admin: {
        condition: (_, siblingData) => siblingData.populateBy === 'collection',
        description: 'Заповнюється автоматично під час читання',
        disabled: true,
        step: 1,
      },
      label: 'Усього знайдено',
    },
  ],
  interfaceName: 'CarouselBlock',
  labels: {
    plural: 'Каруселі',
    singular: 'Карусель',
  },
}
