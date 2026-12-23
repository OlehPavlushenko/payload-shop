// The guest admin («Гостьовий режим»): a public, read-only look at the admin on a SEPARATE copy of the shop with made-up
// data (pnpm demo:shop serve --guest; never the live shop). GUEST_ADMIN=1 turns it on; the login page then has one button
// instead of the form (components/BeforeLogin → /next/guest), which sets a cookie; whoever has it is the copy's made-up
// owner. Two keys on purpose: without the account GUEST_EMAIL in the database (only demo-shop/prepare makes it) the flag
// alone lets nobody in. Nothing can be written, in three layers: guestAnswer() refuses the requests (the API route; for
// /next/* src/proxy.ts, only when the browser has the cookie, for the message's sake), lib/guest.server seals Payload's
// Local API and database adapter (this one holds for everybody), and SQLite itself is set to query_only.
// Plain functions, no imports: used by the proxy, the API route, the plugin (plugins/guestAdmin) and tests.
export const GUEST_COOKIE = 'shop-guest'
/** The made-up owner of the demo copy (scripts/demo-shop/owner.mjs). */
export const GUEST_EMAIL = 'demo@example.test'
/** The answer to «Оформити замовлення». */
export const GUEST_ORDER =
  'Це демо, тож замовлення не створюється. Як його бачить менеджер, дивіться в адмінці: «Замовлення».'
export const GUEST_MESSAGE = 'Це гостьовий режим: дивитися можна все, але зміни не зберігаються.'

/** The demo's card in a shared link: its own picture (public/demo-card.png, 1200×630), no Payload texts. */
export const DEMO_CARD = {
  type: 'website' as const,
  title: 'Демо інтернет-магазину: вітрина й адмінка',
  description:
    'Подивіться як покупець і як власник: каталог, оформлення, замовлення, аналітика. Без реєстрації, дані вигадані.',
  siteName: 'Демо-магазин',
  images: [
    {
      url: `${process.env.NEXT_PUBLIC_SERVER_URL ?? ''}/demo-card.png`,
      width: 1200,
      height: 630,
    },
  ],
}

/** A page of this site to go on to after «Увійти як гість» («/products/x?variant=3»), else null. */
export function guestTarget(to: unknown): string | null {
  if (typeof to !== 'string' || !to.startsWith('/') || to.length > 500) return null
  try {
    const u = new URL(to, 'http://shop.test')
    // «//other.site», «/\\other.site» resolve to another host
    if (
      u.origin !== 'http://shop.test' ||
      /^\/{2}|^\/(admin\/login|next|api)(\/|$)/.test(u.pathname)
    )
      return null
    return u.pathname + u.search
  } catch {
    return null
  }
}

/** On only in a production build: a dev server would push the schema without the lock tables (plugins/guestAdmin). */
export const guestMode = () =>
  process.env.GUEST_ADMIN === '1' && process.env.NODE_ENV === 'production'

/** The Set-Cookie value that lets a guest in for 12 hours, or (`off`) out. */
export const guestCookie = (off = false) =>
  `${GUEST_COOKIE}=${off ? '' : '1'}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${off ? 0 : 43_200}` +
  ((process.env.NEXT_PUBLIC_SERVER_URL ?? '').startsWith('https://') ? '; Secure' : '')

// POSTs that only count something and answer: prices of an order or a cart, a discount's and an export's preview
const READING_POSTS = [
  /^\/api\/orders\/manual\/preview$/,
  /^\/api\/discounts\/\d+\/preview$/,
  /^\/api\/exports\/export-preview$/,
  /^\/api\/plugin-seo\/generate-(title|description|url|image)$/,
  /^\/next\/cart\/price$/,
  /^\/next\/gift-card\/check$/,
  // Writes in memory only (lib/guestCarts.server) or nothing (the wheel gives the sector's shared code)
  /^\/api\/carts$/,
  /^\/api\/carts\/\d+\/(add-item|remove-item|update-item|clear)$/,
  /^\/next\/spin$/,
  /^\/next\/guest$/,
]

/**
 * What the guest copy answers to a request instead of the shop's own code; null = let it through (the guest mode is
 * off, or the request only reads).
 */
export function guestAnswer(req: {
  method: string
  url: string
  headers: Headers
}): Response | null {
  if (!guestMode()) return null
  const { pathname, searchParams } = new URL(req.url)
  const path = pathname.replace(/\/+$/, '')
  const refuse = (message = GUEST_MESSAGE) =>
    // `message` for our own api(), `errors` for Payload's forms: both show it as a toast
    Response.json({ ok: false, message, errors: [{ message }] }, { status: 403 })
  // The job runner is a GET that writes; GraphQL ignores the method-override header below, so it is closed first
  if (/^\/api\/(payload-jobs\/run|graphql)(\/|$)/.test(path)) return refuse()
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null
  if (path === '/api/users/logout')
    return Response.json({ message: 'OK' }, { headers: { 'Set-Cookie': guestCookie(true) } })
  // Column choices and open tabs: the admin saves them by itself, so no message
  if (path.startsWith('/api/payload-preferences/'))
    return Response.json({ message: 'OK', doc: null })
  // The checkout keeps its form by itself while the visitor types: nothing is kept, no error in the console
  if (path === '/next/track' || path === '/next/checkout/draft')
    return new Response(null, { status: 204 })
  if (path === '/next/checkout') return refuse(GUEST_ORDER)
  // Payload sends long reads as POST with this header
  const override =
    req.headers.get('X-Payload-HTTP-Method-Override') ?? req.headers.get('X-HTTP-Method-Override')
  if (req.method === 'POST' && override === 'GET' && path.startsWith('/api/')) return null
  // A subscription's and an A/B test's page load this way; their endpoints refuse a guest any other action
  if (searchParams.has('view') && /^\/api\/(subscriptions|ab-tests)\/\d+\/manage$/.test(path))
    return null
  // «Змінити товари» and «Повернення коштів» count the sums; the endpoint refuses a guest any other action at this address
  if (searchParams.has('plan') && /^\/api\/orders\/\d+\/manage$/.test(path)) return null
  if (req.method === 'POST' && READING_POSTS.some((r) => r.test(path))) return null
  return refuse()
}
