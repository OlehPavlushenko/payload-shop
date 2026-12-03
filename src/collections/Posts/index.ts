// Posts collection (the shop blog): title, cover image, excerpt, rich text with headings/links/lists,
// author and date, SEO tab, drafts with autosave. Revalidates /blog and the post page on change.
// The rich text features are shared with scripts/import-shopify.ts (postContentFeatures) so imported
// HTML only produces nodes this editor knows.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig } from 'payload'
import { slugField } from 'payload'

import {
  BlocksFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { revalidatePath } from 'next/cache'

import { adminOnly } from '@/access/adminOnly'
import { adminOrPublishedStatus } from '@/access/adminOrPublishedStatus'
import type { Post } from '@/payload-types'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { postContentFeatures } from './features'
import { ArticleProducts } from '@/blocks/ArticleProducts/config'

const revalidatePost: CollectionAfterChangeHook<Post> = ({ doc, previousDoc, req: { context } }) => {
  if (context.disableRevalidate) return doc
  if (doc._status === 'published' || previousDoc?._status === 'published') {
    revalidatePath('/blog')
    revalidatePath(`/blog/${doc.slug}`)
    if (previousDoc?.slug && previousDoc.slug !== doc.slug) revalidatePath(`/blog/${previousDoc.slug}`)
  }
  return doc
}

const revalidatePostDelete: CollectionAfterDeleteHook<Post> = ({ doc, req: { context } }) => {
  if (context.disableRevalidate) return doc
  revalidatePath('/blog')
  if (doc?.slug) revalidatePath(`/blog/${doc.slug}`)
  return doc
}

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: {
    singular: 'Стаття',
    plural: 'Блог',
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOrPublishedStatus,
    update: adminOnly,
  },
  admin: {
    group: 'Контент',
    defaultColumns: ['title', 'publishedAt', '_status', 'updatedAt'],
    livePreview: {
      url: ({ data, req }) => generatePreviewPath({ slug: data?.slug, collection: 'posts', req }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({ slug: data?.slug as string, collection: 'posts', req }),
    useAsTitle: 'title',
  },
  defaultSort: '-publishedAt',
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок',
      required: true,
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Вміст',
          fields: [
            {
              name: 'heroImage',
              type: 'upload',
              label: 'Обкладинка',
              relationTo: 'media',
            },
            {
              name: 'excerpt',
              type: 'textarea',
              label: 'Короткий опис',
              admin: { description: 'Показується в списку статей.' },
            },
            {
              name: 'content',
              type: 'richText',
              label: 'Текст',
              required: true,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => [
                  ...postContentFeatures(rootFeatures),
                  HorizontalRuleFeature(),
                  // «Товари» inside the article (blocks/ArticleProducts)
                  BlocksFeature({ blocks: [ArticleProducts] }),
                  FixedToolbarFeature(),
                  InlineToolbarFeature(),
                ],
              }),
            },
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
            MetaTitleField({ hasGenerateFn: true }),
            MetaImageField({ relationTo: 'media' }),
            MetaDescriptionField({}),
            PreviewField({
              hasGenerateFn: true,
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'Дата публікації',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        position: 'sidebar',
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) =>
            siblingData._status === 'published' && !value ? new Date() : value,
        ],
      },
    },
    {
      name: 'tags',
      type: 'text',
      hasMany: true,
      label: 'Теми (теги)',
      admin: { position: 'sidebar', description: 'Фільтри в блозі, напр. «Здоровʼя», «Краса».' },
    },
    {
      name: 'authorName',
      type: 'text',
      label: 'Автор',
      admin: { position: 'sidebar' },
    },
    slugField(),
  ],
  hooks: {
    afterChange: [revalidatePost],
    afterDelete: [revalidatePostDelete],
  },
  versions: {
    drafts: { autosave: true },
    maxPerDoc: 50,
  },
}
