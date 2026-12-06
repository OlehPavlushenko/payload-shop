// Content block config: columns of rich text with an optional link (admin labels in Ukrainian).
import type { Block, Field } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

import { link } from '@/fields/link'

const columnFields: Field[] = [
  {
    name: 'size',
    type: 'select',
    label: 'Ширина',
    defaultValue: 'oneThird',
    options: [
      {
        label: 'Третина',
        value: 'oneThird',
      },
      {
        label: 'Половина',
        value: 'half',
      },
      {
        label: 'Дві третини',
        value: 'twoThirds',
      },
      {
        label: 'На всю ширину',
        value: 'full',
      },
    ],
  },
  {
    name: 'richText',
    type: 'richText',
    editor: lexicalEditor({
      features: ({ rootFeatures }) => {
        return [
          ...rootFeatures,
          HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
          FixedToolbarFeature(),
          InlineToolbarFeature(),
        ]
      },
    }),
    label: false,
  },
  {
    name: 'enableLink',
    type: 'checkbox',
    label: 'Додати посилання',
  },
  link({
    overrides: {
      admin: {
        condition: (_: unknown, { enableLink }: { enableLink?: boolean }) => Boolean(enableLink),
      },
    },
  }),
]

export const Content: Block = {
  slug: 'content',
  // Picture in the admin's block chooser (scripts/block-previews.mjs)
  imageURL: '/block-previews/content.webp',
  imageAltText: 'Як виглядає блок на сайті',
  interfaceName: 'ContentBlock',
  labels: {
    plural: 'Текстові блоки',
    singular: 'Текстовий блок',
  },
  fields: [
    {
      name: 'columns',
      type: 'array',
      label: 'Колонки',
      admin: {
        initCollapsed: true,
      },
      fields: columnFields,
    },
  ],
}
