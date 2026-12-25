// Article page like the theme's main-article ("wide" image layout): in a narrow column breadcrumbs, topic
// tags, h1, «Автор: … · date · N хв читання»; the cover 16:9 across the page; then the text in a reading
// column with the table of contents from its h2/h3 headings (sticky on the left from 1200px, a bottom bar
// below that), share links (Facebook, Telegram, Pinterest, copy link) and «Назад до розділу «Блог»»;
// then «Читайте також»: three posts sharing the most tags, ties and the rest by date, with «Усі статті».
// Metadata from the post's SEO fields (OG image falls back to the cover) and BlogPosting JSON-LD.
// A reading progress line along the top of the screen (components/blog/ReadingProgress). Drafts in preview mode. Products in the article (theme.products metafield) are not shown: no such data.
// Uses the Payload Local API, components/blog, components/Media, utilities/blog and generateMeta.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ArticleCard } from '@/components/blog/ArticleCard'
import { ArticleContent } from '@/components/blog/ArticleContent'
import { ArticleToc } from '@/components/blog/ArticleToc'
import { Breadcrumbs } from '@/components/blog/Breadcrumbs'
import { ShareLinks } from '@/components/blog/ShareLinks'
import { Media } from '@/components/Media'
import type { Media as MediaDoc, Post } from '@/payload-types'
import { blogUrl, extractHeadings, postDate, readingTime } from '@/utilities/blog'
import { cn } from '@/utilities/cn'
import { generateMeta } from '@/utilities/generateMeta'
import { getServerSideURL } from '@/utilities/getURL'
import { ReadingProgress } from '@/components/blog/ReadingProgress'
import { siteName, siteUrl } from '@/lib/seo'

type Args = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const posts = await payload.find({
    collection: 'posts',
    depth: 2,
    draft: false,
    overrideAccess: false,
    pagination: false,
    select: { slug: true },
  })
  return posts.docs.map(({ slug }) => ({ slug }))
}

const imageOf = (m: Post['heroImage']): MediaDoc | null => (m && typeof m === 'object' ? m : null)

export default async function PostPage({ params }: Args) {
  const { slug } = await params
  const post = await queryPostBySlug(decodeURIComponent(slug))
  if (!post) return notFound()

  const origin = getServerSideURL()
  const url = `${origin}/blog/${post.slug}`
  const cover = imageOf(post.heroImage)
  const coverUrl = cover?.url ? `${origin}${cover.url}` : undefined
  const headings = extractHeadings(post.content as never)
  const hasToc = headings.length >= 2
  const minutes = readingTime(post.content as never)
  const tags = (post.tags ?? []).filter(Boolean)
  const related = await queryRelated(post)
  const contentId = 'article-content'

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.meta?.description || post.excerpt || undefined,
    image: coverUrl ? [coverUrl] : undefined,
    datePublished: post.publishedAt || undefined,
    dateModified: post.updatedAt,
    // No author named, or the shop's own name typed there → the shop itself (Google wants an author for an article)
    author:
      post.authorName && post.authorName.trim() !== siteName()
        ? { '@type': 'Person', name: post.authorName }
        : { '@type': 'Organization', name: siteName(), url: siteUrl() },
    keywords: tags.length ? tags.join(', ') : undefined,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: 'uk',
    publisher: { '@type': 'Organization', name: siteName(), url: siteUrl() },
    url,
  }

  return (
    <article className="pt-(--section-gap)" data-section="main-article">
      <ReadingProgress contentId={contentId} />
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <header className="container mb-12">
        <div className="mx-auto grid max-w-215 grid-cols-[minmax(0,1fr)] justify-items-start gap-4">
          <Breadcrumbs
            className="w-full"
            items={[{ label: 'Блог', href: '/blog' }, { label: post.title }]}
          />
          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <li key={tag}>
                  <Link
                    className="inline-flex min-h-7 items-center rounded-full bg-muted px-3 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-heading"
                    href={blogUrl({ tags: [tag] })}
                  >
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <h1 className="text-[2.25rem] leading-[1.1] lg:text-[clamp(2.25rem,1.625rem+2.4vw,3rem)]">
            {post.title}
          </h1>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground *:whitespace-nowrap sm:[&>*:not(:last-child)]:after:ms-3 sm:[&>*:not(:last-child)]:after:content-['·']">
            {post.authorName && <span>Автор: {post.authorName}</span>}
            {post.publishedAt && (
              <time dateTime={post.publishedAt}>{postDate(post.publishedAt)}</time>
            )}
            <span>{minutes} хв читання</span>
          </p>
        </div>
      </header>

      {cover && (
        <div className="container mb-12">
          <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-muted">
            <Media
              htmlElement={null}
              fill
              imgClassName="object-cover"
              priority
              resource={cover}
              size="(min-width: 1440px) 1344px, 100vw"
            />
          </div>
        </div>
      )}

      <div className={cn('container', !related.length && 'pb-(--section-gap)')}>
        <div
          className={cn(
            'mx-auto grid max-w-215 grid-cols-1 gap-8',
            hasToc &&
              'min-[1200px]:max-w-none min-[1200px]:grid-cols-[200px_minmax(0,1fr)_200px] min-[1200px]:items-start min-[1200px]:gap-12',
          )}
        >
          {hasToc && (
            <nav
              aria-label="На цій сторінці"
              className="min-[1200px]:sticky min-[1200px]:top-6 max-[1199px]:contents"
            >
              <ArticleToc contentId={contentId} headings={headings} />
            </nav>
          )}
          <div
            className={cn(
              'min-w-0',
              hasToc &&
                'min-[1200px]:w-full min-[1200px]:max-w-[860px] min-[1200px]:justify-self-center',
            )}
          >
            <ArticleContent data={post.content} headings={headings} id={contentId} />
            <ShareLinks image={coverUrl} title={post.title} url={url} />
            <Link
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-heading hover:text-primary"
              href="/blog"
            >
              <svg
                aria-hidden
                className="size-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Назад до розділу «Блог»
            </Link>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="read-next" className="mt-16 border-t pt-12 pb-(--section-gap)">
          <div className="container grid gap-6">
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
              <h2 className="text-2xl leading-8" id="read-next">
                Читайте також
              </h2>
              <Link
                className="inline-flex items-center gap-1 text-sm font-semibold text-heading hover:text-primary"
                href="/blog"
              >
                Усі статті
                <svg
                  aria-hidden
                  className="size-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
            <ul className="grid grid-cols-1 gap-x-5 gap-y-8 md:grid-cols-3 lg:gap-x-6">
              {related.map((p) => (
                <li key={p.id}>
                  <ArticleCard post={p} showExcerpt={false} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const post = await queryPostBySlug(decodeURIComponent(slug))
  if (!post) return { title: 'Статтю не знайдено' }
  // The cover stands in for a missing SEO image
  const withImage = post.meta?.image
    ? post
    : { ...post, meta: { ...post.meta, image: post.heroImage } }
  const meta = await generateMeta({ doc: withImage as Post })
  return {
    ...meta,
    description: meta.description || post.excerpt || undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      ...meta.openGraph,
      type: 'article',
      url: `${getServerSideURL()}/blog/${post.slug}`,
      publishedTime: post.publishedAt || undefined,
      authors: post.authorName ? [post.authorName] : undefined,
      tags: post.tags?.length ? post.tags : undefined,
    },
  }
}

async function queryPostBySlug(slug: string) {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'posts',
    depth: 2,
    draft,
    limit: 1,
    overrideAccess: draft,
    pagination: false,
    where: {
      and: [
        { slug: { equals: slug } },
        ...(draft ? [] : [{ _status: { equals: 'published' as const } }]),
      ],
    },
  })
  return result.docs[0] ?? null
}

/** Three other posts: the most shared tags first, then the newest (the theme ranks the same way). */
async function queryRelated(post: Post) {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'posts',
    depth: 2,
    draft: false,
    limit: 50,
    overrideAccess: false,
    sort: '-publishedAt',
    where: { and: [{ _status: { equals: 'published' } }, { id: { not_equals: post.id } }] },
    select: {
      title: true,
      slug: true,
      heroImage: true,
      coverImage: true,
      excerpt: true,
      publishedAt: true,
      tags: true,
      content: true,
    },
  })
  const mine = new Set(post.tags ?? [])
  return docs
    .map((d, order) => ({ d, order, shared: (d.tags ?? []).filter((t) => mine.has(t)).length }))
    .sort((a, b) => b.shared - a.shared || a.order - b.order)
    .slice(0, 3)
    .map(({ d }) => d)
}
