// Posts collection (the shop blog): title, cover image, excerpt, rich text with headings/links/lists,
// author and date, SEO tab, drafts with autosave. Revalidates /blog and the post page on change.
// The rich text features are shared with scripts/import-shopify.ts (postContentFeatures) so imported
// HTML only produces nodes this editor knows.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig } from 'payload'
import { slugField } from 'payload'

import {
  BlocksFeature,
  FixedToolbarFeature,
  HorizontalRuleFeature,
  UploadFeature,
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

import { allow } from '@/access/roles'
import { adminOrPublishedStatus } from '@/access/adminOrPublishedStatus'
import type { Post } from '@/payload-types'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { postContentFeatures } from './features'
import { ArticleProducts } from '@/blocks/ArticleProducts/config'
import { shopSlugify } from '@/lib/slug'
import { postHistory } from '@/lib/changeLog.server'
import { indexNowHook } from '@/lib/indexNow.server'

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
    create: allow('content'),
    delete: allow('content'),
    read: adminOrPublishedStatus,
    update: allow('content'),
  },
  admin: {
    group: 'Контент',
    defaultColumns: ['title', 'publishedAt', '_status', 'updatedAt'],
    components: { views: { edit: { history: { Component: '@/components/admin/ChangeHistory#ChangeHistory', path: '/history', tab: { label: 'Історія', href: '/history', order: 250 } } } } },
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
            { name: 'aiArticle', type: 'ui', admin: { components: { Field: '@/components/admin/AiWriters#AiArticle' } } },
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
                  // A photo inside the text («/» → «Завантаження»), from the media library
                  UploadFeature({ collections: { media: { fields: [] } } }),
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
            MetaTitleField({ hasGenerateFn: true, overrides: { label: 'Заголовок для Google' } }),
            MetaImageField({ relationTo: 'media', overrides: { label: 'Картинка для соцмереж' } }),
            MetaDescriptionField({ hasGenerateFn: true, overrides: { label: 'Опис для Google' } }),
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
    slugField({ slugify: shopSlugify('posts') }),
  ],
  hooks: {
    beforeChange: [postHistory.beforeChange],
    afterChange: [revalidatePost, postHistory.afterChange, indexNowHook],
    afterDelete: [revalidatePostDelete],
  },
  versions: {
    drafts: { autosave: true },
    maxPerDoc: 50,
  },
}
