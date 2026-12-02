// Category addresses: a brand lives at /brands/<slug>, any other category at /catalog/<slug> (the catalogue
// filters stay in the query: /catalog/detoks?form=capsules). A wrong prefix and the old /shop?category=<slug>
// redirect to these. Plain TypeScript.
export const categoryPath = (slug: string, kind?: string | null) => (kind === 'brand' ? `/brands/${slug}` : `/catalog/${slug}`)
