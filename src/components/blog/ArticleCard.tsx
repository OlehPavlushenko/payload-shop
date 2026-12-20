// Article card like the theme's snippets/article-card: the list cover (coverImage, else the main picture; 3:2), "date · N хв читання", title, excerpt,
// up to three topic tags (links of their own that add/remove the topic on /blog) and "Читати далі →".
// The title's link covers the whole card (::after) so the tags can sit above it (no link inside a link).
// "featured": the blog's newest post — image beside the text from 768px, a bigger title.
// Uses components/Media (next/image), utilities/blog.
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { Post } from '@/payload-types'
import { blogUrl, postDate, postPicture, readingTime, toggleTag } from '@/utilities/blog'
import { cn } from '@/utilities/cn'
import { tieNumbers } from '@/utilities/tieNumbers'

export type CardPost = Pick<
  Post,
  | 'id'
  | 'title'
  | 'slug'
  | 'heroImage'
  | 'coverImage'
  | 'excerpt'
  | 'publishedAt'
  | 'tags'
  | 'content'
>

type Props = {
  post: CardPost
  featured?: boolean
  priority?: boolean
  showExcerpt?: boolean
  showTags?: boolean
  /** Topics chosen on /blog (their tags are marked and remove themselves); search terms kept in tag links */
  chosenTags?: string[]
  headingTag?: 'h2' | 'h3'
  sizes?: string
}

export function ArticleCard({
  post,
  featured = false,
  priority = false,
  showExcerpt = true,
  showTags = false,
  chosenTags = [],
  headingTag: Heading = 'h3',
  sizes = '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw',
}: Props) {
  const tags = (post.tags ?? []).filter(Boolean).slice(0, 3)
  const minutes = readingTime(post.content as never)
  const picture = postPicture(post)

  return (
    <article
      className={cn(
        'group relative grid h-full content-start gap-2',
        featured && 'md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-center md:gap-12',
        'has-[a.card-link:focus-visible]:rounded-lg has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-ring has-[a.card-link:focus-visible]:ring-offset-4',
      )}
    >
      <div
        className={cn(
          'relative aspect-4/3 overflow-hidden rounded-lg bg-muted',
          featured ? 'mb-1 md:mb-0' : 'mb-1',
        )}
      >
        {picture && (
          <Media
            htmlElement={null}
            fill
            imgClassName="object-cover transition-[scale] duration-500 ease-out group-hover:scale-[1.04]"
            priority={priority}
            resource={picture}
            size={sizes}
          />
        )}
      </div>
      <div className="grid content-start gap-2">
        {post.publishedAt && (
          <span className="text-xs leading-4 text-muted-foreground">
            <time dateTime={post.publishedAt}>{postDate(post.publishedAt)}</time> · {minutes} хв
            читання
          </span>
        )}
        <Heading
          className={cn(
            'm-0 font-heading text-heading transition-colors group-hover:text-primary',
            featured
              ? 'text-2xl leading-8 text-balance lg:text-[2.5rem] lg:leading-[1.1]'
              : 'text-lg leading-7',
          )}
        >
          <Link
            className="card-link after:absolute after:inset-0 after:content-[''] focus-visible:ring-0 focus-visible:ring-offset-0"
            href={`/blog/${post.slug}`}
          >
            {post.title}
          </Link>
        </Heading>
        {showExcerpt && post.excerpt && (
          <p
            className={cn(
              'm-0 text-sm leading-5',
              featured
                ? 'line-clamp-3 md:line-clamp-4 md:text-base md:leading-6 lg:text-lg lg:leading-7'
                : 'line-clamp-3',
            )}
          >
            {tieNumbers(post.excerpt)}
          </p>
        )}
        {showTags && tags.length > 0 && (
          <ul className="relative z-10 flex flex-wrap gap-1">
            {tags.map((tag) => {
              const active = chosenTags.includes(tag)
              return (
                <li key={tag}>
                  <Link
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'inline-flex min-h-7 items-center rounded-full px-3 text-xs transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-heading',
                    )}
                    href={blogUrl({ tags: toggleTag(chosenTags, tag) })}
                    scroll={false}
                  >
                    {tag}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        <span
          aria-hidden
          className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-heading"
        >
          Читати далі
          <svg
            className="size-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
    </article>
  )
}
