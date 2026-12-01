// Blog index: published posts as cards (cover, date, title, excerpt), newest first; uses the Payload Local API.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { formatDateTime } from '@/utilities/formatDateTime'

export const metadata: Metadata = {
  title: 'Блог',
  description: 'Статті про здоров’я, догляд і натуральні продукти.',
}

export default async function BlogPage() {
  const payload = await getPayload({ config: configPromise })
  const { docs: posts } = await payload.find({
    collection: 'posts',
    draft: false,
    overrideAccess: false,
    pagination: false,
    sort: '-publishedAt',
    where: { _status: { equals: 'published' } },
    select: { title: true, slug: true, heroImage: true, excerpt: true, publishedAt: true },
  })

  return (
    <div className="container py-16">
      <h1 className="mb-10 text-4xl font-medium">Блог</h1>

      {posts.length === 0 ? (
        <p className="text-muted-foreground">Статей поки немає.</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id}>
              <Link className="group block" href={`/blog/${post.slug}`}>
                <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-lg border bg-primary-foreground">
                  {post.heroImage && typeof post.heroImage === 'object' && (
                    <Media
                      fill
                      imgClassName="object-cover transition duration-300 group-hover:scale-105"
                      resource={post.heroImage}
                      size="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    />
                  )}
                </div>
                {post.publishedAt && (
                  <time className="text-sm text-muted-foreground" dateTime={post.publishedAt}>
                    {formatDateTime({ date: post.publishedAt, format: 'd MMMM yyyy' })}
                  </time>
                )}
                <h2 className="mt-2 text-xl font-medium leading-snug group-hover:underline">
                  {post.title}
                </h2>
                {post.excerpt && <p className="mt-3 text-muted-foreground">{post.excerpt}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
