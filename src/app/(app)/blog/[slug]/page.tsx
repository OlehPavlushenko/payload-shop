// Blog post page: title, date and author, cover image and the rich text body; drafts in preview mode.
// Uses the Payload Local API, the RichText and Media components, SEO metadata from the post.
import configPromise from '@payload-config'
import { ChevronLeftIcon } from 'lucide-react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { RichText } from '@/components/RichText'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/utilities/formatDateTime'
import { generateMeta } from '@/utilities/generateMeta'

type Args = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const posts = await payload.find({
    collection: 'posts',
    draft: false,
    overrideAccess: false,
    pagination: false,
    select: { slug: true },
  })
  return posts.docs.map(({ slug }) => ({ slug }))
}

export default async function PostPage({ params }: Args) {
  const { slug } = await params
  const post = await queryPostBySlug(decodeURIComponent(slug))
  if (!post) return notFound()

  return (
    <article className="container py-12">
      <Button asChild variant="ghost" className="mb-6">
        <Link href="/blog">
          <ChevronLeftIcon />
          Усі статті
        </Link>
      </Button>

      <header className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-medium leading-tight md:text-5xl">{post.title}</h1>
        <p className="mt-4 text-muted-foreground">
          {post.publishedAt && (
            <time dateTime={post.publishedAt}>
              {formatDateTime({ date: post.publishedAt, format: 'd MMMM yyyy' })}
            </time>
          )}
          {post.publishedAt && post.authorName && ' · '}
          {post.authorName}
        </p>
      </header>

      {post.heroImage && typeof post.heroImage === 'object' && (
        <div className="relative mx-auto mt-10 aspect-[16/9] max-w-5xl overflow-hidden rounded-lg border">
          <Media fill imgClassName="object-cover" priority resource={post.heroImage} size="(min-width: 1024px) 1024px, 100vw" />
        </div>
      )}

      <RichText className="mx-auto mt-10 max-w-3xl" data={post.content} enableGutter={false} />
    </article>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  return generateMeta({ doc: await queryPostBySlug(decodeURIComponent(slug)) })
}

async function queryPostBySlug(slug: string) {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'posts',
    draft,
    limit: 1,
    overrideAccess: draft,
    pagination: false,
    where: {
      and: [{ slug: { equals: slug } }, ...(draft ? [] : [{ _status: { equals: 'published' as const } }])],
    },
  })
  return result.docs[0] ?? null
}
