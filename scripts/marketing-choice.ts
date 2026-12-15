// The owner's marketing choice (2026-12-14, docs/admin-pass/1-marketing.md): one «email → discount» offer — the
// fortune wheel stays as the lead magnet, the promo popup goes off; A/B tests (app abTests) off until launch.
// Run: `pnpm marketing:choice` (dev DB) or on the server, then restart the shop (app choices live in its memory).
// Uses the Payload Local API (globals promo, shop-apps).
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })

const promo = (await payload.findGlobal({ slug: 'promo', depth: 0, overrideAccess: true })) as {
  popup?: Record<string, unknown>
  wheel?: Record<string, unknown>
}
await payload.updateGlobal({
  slug: 'promo',
  data: { popup: { ...promo.popup, enabled: false } } as never,
  overrideAccess: true,
  context: { disableRevalidate: true },
})

const apps = (await payload.findGlobal({ slug: 'shop-apps', depth: 0, overrideAccess: true })) as {
  enabled?: Record<string, boolean>
}
await payload.updateGlobal({
  slug: 'shop-apps',
  data: { enabled: { ...(apps.enabled ?? {}), abTests: false } },
  overrideAccess: true,
  context: { disableRevalidate: true },
})

console.log(
  `promo popup: off · wheel: ${promo.wheel?.enabled ? 'on' : 'OFF (turn it on in the admin)'} · A/B tests: off`,
)
process.exit(0)
