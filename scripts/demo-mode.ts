// `pnpm demo:mode on|off`: turns «Режим демо» (store-access hideFromSearch: open site, noindex, empty sitemap) on or
// off through the Local API, then asks the running storefront to drop robots / sitemap (POST /next/revalidate).
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const arg = process.argv.find((a) => a === 'on' || a === 'off')
if (!arg) {
  console.log('pnpm demo:mode on|off')
  process.exit(1)
}
const payload = await getPayload({ config: configPromise })
await payload.updateGlobal({
  slug: 'store-access',
  overrideAccess: true,
  context: { disableRevalidate: true },
  data: { hideFromSearch: arg === 'on' },
})
const site = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
await fetch(`${site}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ tags: ['global_store-access'], paths: ['/robots.txt', '/sitemap.xml'] }),
}).catch(() => null)
console.log(
  `Режим демо: ${arg === 'on' ? 'увімкнено — сайт прихований від пошукових систем' : 'вимкнено'}`,
)
process.exit(0)
