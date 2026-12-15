// Smoke tests' globalSetup: asks the fresh test server for each route once, so its first render (data cache,
// images) is out of the tests' own timeouts and a route that fails to render shows up here early.
// Plain fetch against tests/smoke/env SMOKE_URL; failures are left for the tests to report.
import { SMOKE_URL } from './env'

const ROUTES = [
  '/',
  '/catalog/zdorov-ya',
  '/shop',
  '/products/macrosorb-sorbent',
  '/search?q=колаген',
  '/checkout',
  '/blog',
  '/sitemap.xml',
  '/no-such-page-smoke',
  '/admin/login',
]

export default async function warmup() {
  const started = Date.now()
  for (const route of ROUTES) {
    await fetch(SMOKE_URL + encodeURI(route), { signal: AbortSignal.timeout(180_000) }).catch(
      () => null,
    )
  }
  console.log(
    `[smoke] warm-up of ${ROUTES.length} routes: ${Math.round((Date.now() - started) / 1000)} s`,
  )
}
