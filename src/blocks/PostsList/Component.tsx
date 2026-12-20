// Latest posts block: the newest published blog posts as cards (cover, date, title, excerpt) like /blog —
// a swipeable row on phones, 2 or 4 columns on larger screens. «Головна стаття + список» (layout: featured): the
// newest big on the left (7 of 12 columns), the next ones as rows with a small cover on the right; phones: the big one
// on top, the list under it. Uses the Payload Local API, components/Media,
// utilities/formatDateTime and ../shared/SectionHeading.
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { postHeroPicture, postPicture } from '@/utilities/blog'
import type { PostsListBlock as Props } from '@/payload-types'
import { formatDateTime } from '@/utilities/formatDateTime'
import { tieNumbers } from '@/utilities/tieNumbers'

import { SectionHeading } from '../shared/SectionHeading'

export const PostsListBlock: React.FC<Props> = async ({
  eyebrow,
  heading,
  linkLabel,
  limit,
  layout,
}) => {
  const payload = await getPayload({ config: configPromise })
  const { docs: posts } = await payload.find({
    collection: 'posts',
    depth: 2,
    draft: false,
    limit: limit ?? 4,
    overrideAccess: false,
    pagination: false,
    sort: '-publishedAt',
    where: { _status: { equals: 'published' } },
    select: {
      title: true,
      slug: true,
      heroImage: true,
      coverImage: true,
      excerpt: true,
      publishedAt: true,
    },
  })
  if (!posts.length) return null
  const date = (at?: string | null) =>
    at ? (
      <time className="text-[13px] text-muted-foreground" dateTime={at}>
        {formatDateTime({ date: at, format: 'd MMMM yyyy' })}
      </time>
    ) : null

  if (layout === 'featured' && posts.length > 1) {
    const [first, ...rest] = posts
    return (
      <section className="container">
        <SectionHeading eyebrow={eyebrow} heading={heading} href="/blog" linkLabel={linkLabel} />
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
          <Link className="group block lg:col-span-7" href={`/blog/${first.slug}`}>
            <div className="relative mb-5 aspect-[16/9] overflow-hidden rounded-[calc(var(--radius)*1.6)] bg-secondary">
              {postHeroPicture(first) && (
                <Media
                  fill
                  imgClassName="object-cover transition duration-500 group-hover:scale-[1.03]"
                  resource={postHeroPicture(first)!}
                  size="(min-width: 1024px) 60vw, 100vw"
                />
              )}
            </div>
            {date(first.publishedAt)}
            <h3 className="mt-2 font-sans text-2xl leading-tight font-semibold tracking-[-0.01em] text-heading group-hover:text-primary md:text-[28px]">
              {first.title}
            </h3>
            {first.excerpt && (
              <p className="mt-3 line-clamp-2 max-w-[60ch] leading-relaxed text-muted-foreground">
                {tieNumbers(first.excerpt)}
              </p>
            )}
          </Link>
          <ul className="grid content-start divide-y lg:col-span-5 [&>li:first-child>a]:pt-0">
            {rest.map((post) => (
              <li key={post.id}>
                <Link
                  className="group flex items-center gap-4 py-4 md:gap-5 md:py-5"
                  href={`/blog/${post.slug}`}
                >
                  <span className="relative aspect-4/3 w-24 shrink-0 overflow-hidden rounded-lg bg-secondary md:w-36">
                    {postPicture(post) && (
                      <Media
                        fill
                        imgClassName="object-cover transition duration-500 group-hover:scale-[1.05]"
                        resource={postPicture(post)!}
                        size="(min-width: 768px) 288px, 192px"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    {date(post.publishedAt)}
                    <span className="mt-1 line-clamp-2 block text-[16px] leading-snug font-semibold text-heading group-hover:text-primary md:text-[17px]">
                      {post.title}
                    </span>
                    {post.excerpt && (
                      <span className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground max-md:hidden">
                        {tieNumbers(post.excerpt)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    )
  }

  return (
    <section className="container">
      <SectionHeading eyebrow={eyebrow} heading={heading} href="/blog" linkLabel={linkLabel} />
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 scrollbar-none md:mx-0 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-10 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
        {posts.map((post) => (
          <li className="w-[78%] shrink-0 snap-start md:w-auto" key={post.id}>
            <Link className="group block" href={`/blog/${post.slug}`}>
              <div className="relative mb-4 aspect-4/3 overflow-hidden rounded-lg bg-secondary">
                {postPicture(post) && (
                  <Media
                    fill
                    imgClassName="object-cover transition duration-500 group-hover:scale-[1.03]"
                    resource={postPicture(post)!}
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
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {tieNumbers(post.excerpt)}
                </p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
