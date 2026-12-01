// Latest posts block: the newest published blog posts as cards (cover, date, title, excerpt) like /blog —
// a swipeable row on phones, 2 or 4 columns on larger screens. Uses the Payload Local API, components/Media,
// utilities/formatDateTime and ../shared/SectionHeading.
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import type { PostsListBlock as Props } from '@/payload-types'
import { formatDateTime } from '@/utilities/formatDateTime'

import { SectionHeading } from '../shared/SectionHeading'

export const PostsListBlock: React.FC<Props> = async ({ heading, linkLabel, limit }) => {
  const payload = await getPayload({ config: configPromise })
  const { docs: posts } = await payload.find({
    collection: 'posts',
    draft: false,
    limit: limit ?? 4,
    overrideAccess: false,
    pagination: false,
    sort: '-publishedAt',
    where: { _status: { equals: 'published' } },
    select: { title: true, slug: true, heroImage: true, excerpt: true, publishedAt: true },
  })
  if (!posts.length) return null

  return (
    <section className="container py-10 md:py-14">
      <SectionHeading heading={heading} href="/blog" linkLabel={linkLabel} />
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-10 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
        {posts.map((post) => (
          <li className="w-[78%] shrink-0 snap-start md:w-auto" key={post.id}>
            <Link className="group block" href={`/blog/${post.slug}`}>
              <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-[var(--radius)] bg-secondary">
                {post.heroImage && typeof post.heroImage === 'object' && (
                  <Media
                    fill
                    imgClassName="object-cover transition duration-500 group-hover:scale-[1.03]"
                    resource={post.heroImage}
                    size="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 80vw"
                  />
                )}
              </div>
              {post.publishedAt && (
                <time className="text-[13px] text-muted-foreground" dateTime={post.publishedAt}>
                  {formatDateTime({ date: post.publishedAt, format: 'd MMMM yyyy' })}
                </time>
              )}
              <h3 className="mt-1.5 line-clamp-2 font-sans text-[17px] leading-snug font-semibold tracking-normal text-heading group-hover:text-primary">
                {post.title}
              </h3>
              {post.excerpt && (
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
