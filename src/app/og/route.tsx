// GET /og?t=<title>&h=<sig>: the shop's share card 1200×630 PNG for a page without its own picture (lib/ogCard signs
// the title): the logo, the page title and the site's address in the site theme's colours (lib/theme themeColors).
// The shop's own card (title = the shop name: the home page) shows the Footer global's «about» text instead.
// Outside /next on purpose — robots.txt closes /next, and link previews (Telegram, Facebook, X) must fetch it.
// Cached for a day in browsers, a year in a CDN (the title is in the address); a card drawn without the logo (it did
// not load) is not cached, so the next preview gets the full one.
// Uses next/og ImageResponse, src/fonts/Inter-Bold.ttf (has Cyrillic), the Header / Footer / site-theme globals.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ImageResponse } from 'next/og'

import { OG_SIZE, ogSig, ogText } from '@/lib/ogCard'
import { absUrl, siteName } from '@/lib/seo'
import { themeColors } from '@/lib/theme'
import type { Footer, Header, Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

let font: Promise<Buffer> | null = null

// The logo as a data URL (the card renderer reads PNG / JPEG / SVG; webp and others are left out)
async function logoData(logo: Header['logo']): Promise<string | null> {
  const m = logo && typeof logo === 'object' ? (logo as Media) : null
  if (!m?.url || !/^image\/(png|jpeg|svg\+xml)$/.test(m.mimeType ?? '')) return null
  const res = await fetch(absUrl(m.url), { signal: AbortSignal.timeout(4000) }).catch(() => null)
  if (!res?.ok) return null
  return `data:${m.mimeType};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
}

// The «about» text cut at a word, ≤ 150 characters
const lead = (s: string | null | undefined) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > 150 ? `${t.slice(0, 150).replace(/\s+\S*$/, '')}…` : t
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const title = ogText(q.get('t') ?? '')
  if (!title || q.get('h') !== ogSig(title)) return new Response('Not found', { status: 404 })

  const [header, footer, theme] = await Promise.all([
    getCachedGlobal('header', 1)() as Promise<Header>,
    getCachedGlobal('footer', 0)() as Promise<Footer>,
    getCachedGlobal('site-theme', 0)().catch(() => null),
  ])
  font ??= readFile(join(process.cwd(), 'src/fonts/Inter-Bold.ttf'))
  const [inter, logo] = await Promise.all([font, logoData(header.logo)])
  const c = themeColors(theme as never)
  const name = siteName()
  const host = new URL(absUrl('/')).host
  const own = title === name
  const about = own ? lead(footer.about) : ''
  const size = title.length > 70 ? 54 : title.length > 40 ? 66 : 80

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 72px',
        background: c.background,
        borderBottom: `18px solid ${c.primary}`,
        fontFamily: 'Inter',
        position: 'relative',
      }}
    >
      {/* A soft circle of the accent colour in the empty corner */}
      <div
        style={{
          position: 'absolute',
          right: -160,
          top: -160,
          width: 560,
          height: 560,
          borderRadius: 280,
          background: c.primary,
          opacity: 0.08,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', height: 96 }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a page
          <img
            alt=""
            height={96}
            src={logo}
            style={{ objectFit: 'contain', objectPosition: 'left' }}
            width={360}
          />
        ) : (
          <div style={{ fontSize: 40, color: c.primary }}>{name}</div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1000 }}>
        {/* The home card: the logo already says the name; the «about» line takes the middle */}
        {!(own && logo && about) && (
          <div style={{ display: 'flex', fontSize: size, lineHeight: 1.12, color: c.heading }}>
            {title}
          </div>
        )}
        {about && (
          <div style={{ display: 'flex', fontSize: 44, lineHeight: 1.3, color: c.heading }}>
            {about}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          fontSize: 30,
          color: c.foreground,
        }}
      >
        <div style={{ width: 48, height: 6, borderRadius: 3, background: c.primary }} />
        {host}
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [{ name: 'Inter', data: inter, weight: 700, style: 'normal' }],
      headers: {
        'Cache-Control':
          logo || !header.logo
            ? 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800'
            : 'no-store',
      },
    },
  )
}
