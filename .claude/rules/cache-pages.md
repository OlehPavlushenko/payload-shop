---
paths:
  - src/app/(app)/**
  - src/components/product/**
  - src/lib/productPages*
  - src/lib/revalidate*
  - src/utilities/**
---

<!-- Storefront cache and page rules (ISR, revalidation, images, speed). Loaded when storefront pages or product components are opened. -->

# Storefront pages and cache

- /products/[slug] is ISR (generateStaticParams [] + revalidate 600): anything shown on it must drop it via
  lib/productPages.server (refreshProductPages / refreshProductOf / refreshAllProductPages). Check the route stays ● in the build.
- /shop, /catalog/<slug>, /brands/<slug> without filters answer from ready HTML in memory (lib/pageCache through
  src/proxy.ts, X-Page-Cache: HIT / MISS; PAGE_CACHE=0 turns it off). So nothing personal may be rendered on them on the
  server (cookies, the account, an A/B variant): do it in the browser. @/lib/revalidate drops these pages too — one more
  reason never to call next/cache directly.
- Client parts of the product page read ?variant / ?option via components/product/ProductParams useProductParams —
  never useSearchParams() there (build error «should be wrapped in a suspense boundary»).
- From Payload hooks import revalidatePath / revalidateTag from `@/lib/revalidate`, never `next/cache` (afterChange runs
  before the commit; the wrapper repeats after the save). Order-driven caches: revalidateTag(tag, 'max').
- Plain <img> of our media go through sizedImage(src, w). Parts shown later (popup, wheel, chat, admin bar, live preview)
  are next/dynamic client chunks loaded on idle / for staff / in a frame. Server-side next/dynamic doesn't split client code.
- Never import react-dom/server in the server graph (Next build error). experimental.inlineCss stays off.
- Import slot components from @/themes/active/<Slot>, never straight from components/; logic in hooks (useProductCard,
  useCartDrawer, useBuyBox) so a client's view reuses it.
- Accent words in headings: render with <Accent text={heading} />, plainText() where a heading is plain text.
- Never take the site's address from Host / X-Forwarded-* on a live shop (lib/checkout/origin).
