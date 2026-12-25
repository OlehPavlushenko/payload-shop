// Pages collection: CMS pages with hero, layout blocks, SEO, drafts and live preview (admin labels in Ukrainian).
// The list: 50 rows, the home page pinned above the table (components/admin/PinnedHome), the slug column «Адреса».
import type { CollectionConfig } from 'payload'

import { mirrorUnpublishedDraft } from '@/lib/drafts.server'
import { Banner } from '@/blocks/Banner/config'
import { Brands } from '@/blocks/Brands/config'
import { CategoryIndex } from '@/blocks/CategoryIndex/config'
import { CategoryList } from '@/blocks/CategoryList/config'
import { Contact } from '@/blocks/Contact/config'
import { ImageText } from '@/blocks/ImageText/config'
import { PageHeader } from '@/blocks/PageHeader/config'
import { PromoGrid } from '@/blocks/PromoGrid/config'
import { ReviewsWall } from '@/blocks/ReviewsWall/config'
import { RichTextBlock } from '@/blocks/RichTextBlock/config'
import { Stats } from '@/blocks/Stats/config'
import { Timeline } from '@/blocks/Timeline/config'
import { CategoryTiles } from '@/blocks/CategoryTiles/config'
import { Faq } from '@/blocks/Faq/config'
import { HeroSlider } from '@/blocks/HeroSlider/config'
import { ImageFeatures } from '@/blocks/ImageFeatures/config'
import { PostsList } from '@/blocks/PostsList/config'
import { ProductList } from '@/blocks/ProductList/config'
import { ForYou } from '@/blocks/ForYou/config'
import { SaleProducts } from '@/blocks/SaleProducts/config'
import { TrustBar } from '@/blocks/TrustBar/config'
import { Stories } from '@/blocks/Stories/config'
import { ShortVideos } from '@/blocks/ShortVideos/config'
import { QuizTeaser } from '@/blocks/QuizTeaser/config'
import { BundleTeaser } from '@/blocks/BundleTeaser/config'
import { Carousel } from '@/blocks/Carousel/config'
import { ThreeItemGrid } from '@/blocks/ThreeItemGrid/config'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import { allow } from '@/access/roles'
import { Archive } from '@/blocks/ArchiveBlock/config'
import { CallToAction } from '@/blocks/CallToAction/config'
import { Content } from '@/blocks/Content/config'
import { FormBlock } from '@/blocks/Form/config'
import { MediaBlock } from '@/blocks/MediaBlock/config'
import { hero } from '@/fields/hero'
import { slugField } from 'payload'
import { adminOrPublishedStatus } from '@/access/adminOrPublishedStatus'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { revalidatePage, revalidateDelete } from './hooks/revalidatePage'
import { BeforeAfter } from '@/blocks/BeforeAfter/config'
import { shopSlugify, slugAddressLabel } from '@/lib/slug'
import { pageHistory } from '@/lib/catalogHistory.server'
import { indexNowHook } from '@/lib/indexNow.server'
import { withBlockTitles } from '@/lib/admin/blockTitles'

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: 'Сторінка',
    plural: 'Сторінки',
  },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: adminOrPublishedStatus,
    update: allow('content'),
  },
  admin: {
    group: 'Контент',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    pagination: { defaultLimit: 50, limits: [25, 50, 100] },
    components: {
      // The home page pinned above the table, with «Відкрити в конструкторі» (it was on page 3 of the list)
      beforeListTable: ['@/components/admin/PinnedHome#PinnedHome'],
      views: {
        edit: {
          history: {
            Component: '@/components/admin/ChangeHistory#ChangeHistory',
            path: '/history',
            tab: { label: 'Історія', href: '/history', order: 250 },
          },
        },
      },
    },
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'pages',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'pages',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок',
      required: true,
    },
    {
      name: 'publishedOn',
      type: 'date',
      label: 'Дата публікації',
      admin: {
        // «2 груд. 2026, 09:26» (date-fns in the admin's Ukrainian), not Payload's «груд. 2, 2026 9:26 ДП»
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
        position: 'sidebar',
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (siblingData._status === 'published' && !value) {
              return new Date()
            }
            return value
          },
        ],
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          fields: [
            // The page builder (theme editor) shows the page beside its sections: point there (admin pass 6)
            {
              name: 'builderLink',
              type: 'ui',
              admin: {
                components: {
                  Field: {
                    path: '@/components/admin/AdminLink#AdminLink',
                    clientProps: {
                      text: 'Зручніше збирати сторінку в конструкторі: сторінка поруч, секції перетягуються й ховаються.',
                      href: '/admin/theme?tab=pages',
                      label: 'Відкрити в конструкторі',
                      idParam: 'page',
                    },
                  },
                },
              },
            },
            // Sections hidden in the theme editor's page builder (block ids; RenderBlocks leaves them out)
            { name: 'hiddenSections', type: 'json', admin: { hidden: true } },
            {
              name: 'layout',
              type: 'blocks',
              label: 'Блоки',
              labels: { singular: 'Блок', plural: 'Блоки' },
              // Folded: a page reads as a list of its sections (headings in the block headers, lib/admin/blockTitles)
              admin: { initCollapsed: true },
              blocks: withBlockTitles([
                PageHeader,
                HeroSlider,
                Stories,
                ShortVideos,
                QuizTeaser,
                BundleTeaser,
                TrustBar,
                CategoryTiles,
                ProductList,
                ForYou,
                SaleProducts,
                Brands,
                ImageFeatures,
                CategoryList,
                PostsList,
                Faq,
                ImageText,
                BeforeAfter,
                Stats,
                Timeline,
                PromoGrid,
                RichTextBlock,
                ReviewsWall,
                Contact,
                CategoryIndex,
                CallToAction,
                Content,
                MediaBlock,
                Archive,
                Carousel,
                ThreeItemGrid,
                Banner,
                FormBlock,
              ]),
              required: true,
            },
          ],
          label: 'Вміст',
        },
        // An old-style banner over the page; the home page and info pages use the blocks in «Вміст» instead
        {
          fields: [hero],
          label: 'Банер (необовʼязково)',
          description:
            'Зазвичай не потрібен: банер головної та шапки інформаційних сторінок — це перші блоки на вкладці «Вміст».',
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
            MetaTitleField({
              hasGenerateFn: true,
              overrides: { label: 'Заголовок для Google' },
            }),
            MetaImageField({
              relationTo: 'media',
              overrides: { label: 'Картинка для соцмереж' },
            }),

            MetaDescriptionField({ hasGenerateFn: true, overrides: { label: 'Опис для Google' } }),
            PreviewField({
              // if the `generateUrl` function is configured
              hasGenerateFn: true,

              // field paths to match the target field for data
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    slugField({ slugify: shopSlugify('pages'), overrides: slugAddressLabel }),
  ],
  hooks: {
    beforeChange: [pageHistory.beforeChange],
    afterChange: [revalidatePage, pageHistory.afterChange, indexNowHook, mirrorUnpublishedDraft],
    afterDelete: [revalidateDelete],
  },
  versions: {
    drafts: {
      autosave: true,
    },
    maxPerDoc: 50,
  },
}
