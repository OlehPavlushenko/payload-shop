// Media collection: uploaded images and short videos (MP4 / WebM, up to 50 MB) with alt text and caption, stored in
// public/media (admin labels in Ukrainian). The alt text may be left empty: it is filled from the file name (the
// product form's «Завантажити кілька» sends «<товар> — фото N» itself). The column stays NOT NULL, so the field keeps
// `required` for the schema, with a validator that lets it through and a label without the asterisk (MediaAltLabel).
// When populated into other documents it brings only alt, caption, file name, type, size in pixels and url (defaultPopulate).
import type { CollectionConfig } from 'payload'

import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import { APIError } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { allow } from '@/access/roles'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const VIDEO_MAX = 50 * 1024 * 1024

/** «shopify-2956-krem_age-control.jpg» → «shopify 2956 krem age control» */
const altFromFile = (name?: string | null) =>
  (name ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Зображення'

export const Media: CollectionConfig = {
  admin: {
    group: 'Контент',
    // The list's search finds a photo by its description too, not only by the file name
    listSearchableFields: ['alt', 'filename'],
  },
  slug: 'media',
  // A photo inside another document (a product's gallery, a block, a menu promo) carries only what is drawn: without
  // this every one brought its dates, size, focal point and thumbnail address into the page's React data (199
  // photos on a product page — about a third of its HTML). Read a media document directly for the rest.
  defaultPopulate: {
    alt: true,
    caption: true,
    filename: true,
    mimeType: true,
    width: true,
    height: true,
    url: true,
  },
  labels: {
    singular: 'Медіафайл',
    plural: 'Медіа',
  },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: () => true,
    update: allow('content'),
  },
  hooks: {
    beforeOperation: [
      ({ operation, req }) => {
        const file = req.file
        if (
          (operation === 'create' || operation === 'update') &&
          file?.mimetype?.startsWith('video/') &&
          file.size > VIDEO_MAX
        )
          throw new APIError(
            'Відео завелике: до 50 МБ. Стисніть його або вкоротіть до 30 с.',
            400,
            null,
            true,
          )
      },
    ],
    beforeChange: [
      ({ data, req }) => {
        if (!data.alt?.trim()) data.alt = altFromFile(data.filename ?? req.file?.name)
        return data
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Альтернативний текст',
      // NOT NULL in the database; an empty value is filled by the beforeChange hook above
      required: true,
      validate: () => true as const,
      admin: {
        description:
          'Що на фото — для пошуковиків і незрячих. Можна лишити порожнім: підставиться назва файлу.',
        components: { Label: '@/components/admin/MediaAltLabel#MediaAltLabel' },
      },
    },
    {
      name: 'caption',
      type: 'richText',
      label: 'Підпис',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
        },
      }),
    },
  ],
  upload: {
    staticDir: path.resolve(dirname, '../../public/media'),
    mimeTypes: ['image/*', 'video/mp4', 'video/webm'],
  },
}
