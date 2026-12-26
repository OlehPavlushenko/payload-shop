// «Читайте в блозі» on the product page: up to three articles that mention this product (lib/blog/productArticles),
// as the blog's own cards. Nothing when there are none. Server component; components/blog/ArticleCard.
import React from 'react'

import { ArticleCard, type CardPost } from '@/components/blog/ArticleCard'

export function ProductArticles({ posts }: { posts: CardPost[] }) {
  if (!posts.length) return null
  return (
    <section aria-labelledby="articles-title" className="container py-12 md:py-16">
      <h2 className="mb-6 text-2xl md:text-3xl" id="articles-title">
        Читайте в блозі
      </h2>
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((p) => (
          <ArticleCard key={p.id} post={p} />
        ))}
      </div>
    </section>
  )
}
