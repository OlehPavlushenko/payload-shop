// An article's text in a reading column like the theme's .rte: 16px / 1.75, at most 72ch, headings a step
// below the page's own (h2 24px, h3 20px), lists, links underlined, quotes with a green bar. h2/h3 get the
// ids of the table of contents (utilities/blog extractHeadings walks the same nodes in the same order) and
// land below the top edge when jumped to; «Товари» blocks in the text render as product rows / cards
// (blocks/ArticleProducts); a photo placed in the text is a rounded full-width image with its alt. Uses the Lexical
// JSX renderer of @payloadcms/richtext-lexical.
import type { DefaultNodeTypes, SerializedBlockNode } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { type JSXConvertersFunction, RichText } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import { ArticleProductsBlock } from '@/blocks/ArticleProducts/Component'
import type { ArticleProductsBlock as ArticleProductsFields } from '@/payload-types'
import type { TocHeading } from '@/utilities/blog'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

type Props = { data: SerializedEditorState; headings: TocHeading[]; id: string; className?: string }

export function ArticleContent({ data, headings, id, className }: Props) {
  let next = 0
  const open: number[] = []
  const converters: JSXConvertersFunction<
    DefaultNodeTypes | SerializedBlockNode<ArticleProductsFields>
  > = ({ defaultConverters }) => ({
    ...defaultConverters,
    // «Товари» placed in the text (blocks/ArticleProducts)
    blocks: {
      articleProducts: ({ node }) => (
        <ArticleProductsBlock
          heading={node.fields.heading}
          products={node.fields.products as never}
        />
      ),
    },
    // A photo from the media library inside the text
    upload: ({ node }) => {
      const m = node.value as
        | {
            url?: string | null
            alt?: string | null
            width?: number | null
            height?: number | null
          }
        | number
      if (typeof m !== 'object' || !m?.url) return null
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={m.alt ?? ''}
          className="h-auto w-full rounded-lg"
          height={m.height ?? undefined}
          loading="lazy"
          src={sizedImage(m.url, 828)}
          width={m.width ?? undefined}
        />
      )
    },
    heading: ({ node, nodesToJSX }) => {
      const children = nodesToJSX({ nodes: node.children })
      const Tag = (['h2', 'h3', 'h4', 'h5', 'h6'].includes(node.tag) ? node.tag : 'h2') as 'h2'
      // An author picks a tag by its size: a jump (h1 → h3) is said as the next level, the look stays
      const own = Number(Tag[1])
      while (open.length && open[open.length - 1] >= own) open.pop()
      const spoken = open.push(own) + 1
      const anchor = node.tag === 'h2' || node.tag === 'h3' ? headings[next++]?.id : undefined
      return (
        <Tag aria-level={spoken === own ? undefined : spoken} className="scroll-mt-36" id={anchor}>
          {children}
        </Tag>
      )
    },
  })

  return (
    <div id={id}>
      <RichText
        className={cn(
          'max-w-[72ch] text-base leading-[1.75]',
          '[&>*+*]:mt-[1em] [&_:is(h2,h3,h4)]:mt-[1.6em] [&_:is(h2,h3,h4)+*]:mt-[0.6em]',
          '[&_h2]:text-2xl [&_h2]:leading-8 [&_h3]:text-xl [&_h3]:leading-7 [&_h4]:text-lg [&_h4]:leading-7',
          '[&_a]:text-heading [&_a]:underline [&_a]:underline-offset-[3px] [&_a:hover]:text-primary',
          '[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:pl-[1.2em] [&_li+li]:mt-1 [&_li::marker]:text-muted-foreground',
          '[&_blockquote]:border-s-[3px] [&_blockquote]:border-primary [&_blockquote]:px-6 [&_blockquote]:py-3 [&_blockquote]:font-heading [&_blockquote]:text-xl [&_blockquote]:text-heading',
          '[&_hr]:my-8 [&_hr]:border-border [&_strong]:font-semibold [&_strong]:text-heading',
          className,
        )}
        converters={converters}
        data={data}
      />
    </div>
  )
}
