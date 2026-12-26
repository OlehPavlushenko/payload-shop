// Adds «Сертифікат» (/gift-card) to the header menu of a shop that is already filled, before «Про мене»; run again —
// nothing changes. The pages show it after the next render. New shops get it from ./settings. Uses the Payload Local API; prints the menu.
//   DATABASE_URL=… FILES_DIR=… CLIENT=lemika PAYLOAD_PUSH=false OUTBOUND_OFF=1 JOBS_OFF=1 pnpm payload run clients/lemika/fill/runGiftMenu.ts
import configPromise from '@payload-config'
import { getPayload } from 'payload'

if (process.env.CLIENT !== 'lemika' || !/lemika/.test(process.env.DATABASE_URL ?? '')) {
  console.error('lemika: set CLIENT=lemika and its own DATABASE_URL')
  process.exit(1)
}
const payload = await getPayload({ config: configPromise })
const { navItems } = await payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true })
const items = [...(navItems ?? [])]

if (!items.some((i) => i.link.url === '/gift-card')) {
  const about = items.findIndex((i) => i.link.url === '/about-us')
  items.splice(about < 0 ? items.length : about, 0, {
    link: { type: 'custom', url: '/gift-card', label: 'Сертифікат' },
    menuStyle: 'list',
  })
  await payload.updateGlobal({
    slug: 'header',
    data: { navItems: items },
    overrideAccess: true,
    context: { disableRevalidate: true },
  })
}

console.log(`Menu: ${items.map((i) => i.link.label).join(' · ')}`)
process.exit(0)
