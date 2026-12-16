// Any deeper address nobody serves (/a/b, /a/b/c…): the shop's own 404 (../../not-found.tsx, with the header, footer
// and lang="uk") instead of Next's bare English page, which it would get with no route matching at all (the app has
// several root layouts, so there is no app-wide not-found). Static routes (/admin, /api, /products/…) still win.
import { notFound } from 'next/navigation'

export default function Missing(): never {
  notFound()
}
