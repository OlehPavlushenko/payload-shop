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
export const GUEST_MESSAGE = 'Це гостьовий режим: дивитися можна все, але зміни не зберігаються.'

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
  const refuse = () =>
    // `message` for our own api(), `errors` for Payload's forms: both show it as a toast
    Response.json(
      { ok: false, message: GUEST_MESSAGE, errors: [{ message: GUEST_MESSAGE }] },
      { status: 403 },
    )
  // The job runner is a GET that writes; GraphQL ignores the method-override header below, so it is closed first
  if (/^\/api\/(payload-jobs\/run|graphql)(\/|$)/.test(path)) return refuse()
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null
  if (path === '/api/users/logout')
    return Response.json({ message: 'OK' }, { headers: { 'Set-Cookie': guestCookie(true) } })
  // Column choices and open tabs: the admin saves them by itself, so no message
  if (path.startsWith('/api/payload-preferences/'))
    return Response.json({ message: 'OK', doc: null })
  if (path === '/next/track') return new Response(null, { status: 204 })
  // Payload sends long reads as POST with this header
  const override =
    req.headers.get('X-Payload-HTTP-Method-Override') ?? req.headers.get('X-HTTP-Method-Override')
  if (req.method === 'POST' && override === 'GET' && path.startsWith('/api/')) return null
  // A subscription's page loads this way; its endpoint refuses a guest any other action
  if (searchParams.has('view') && /^\/api\/subscriptions\/\d+\/manage$/.test(path)) return null
  if (req.method === 'POST' && READING_POSTS.some((r) => r.test(path))) return null
  return refuse()
}
