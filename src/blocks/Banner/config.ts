// Banner block config: styled notice with rich text (admin labels in Ukrainian).
import type { Block } from 'payload'

import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

export const Banner: Block = {
  slug: 'banner',
  fields: [
    {
      name: 'style',
      type: 'select',
      label: 'Стиль',
      defaultValue: 'info',
      options: [
        { label: 'Інформація', value: 'info' },
        { label: 'Попередження', value: 'warning' },
        { label: 'Помилка', value: 'error' },
        { label: 'Успіх', value: 'success' },
      ],
      required: true,
    },
    {
      name: 'content',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
        },
      }),
      label: false,
      required: true,
    },
  ],
  interfaceName: 'BannerBlock',
  labels: {
    plural: 'Банери',
    singular: 'Банер',
  },
}
