// Share cards (Open Graph) for pages without a picture of their own: /og?t=<title>&h=<sig> draws a 1200×630 card
// (app/og/route). The title is signed (HMAC of PAYLOAD_SECRET), so nobody can make our domain draw their text.
// Server only (node:crypto). Used by lib/seo defaultOgImage.
import { createHmac } from 'node:crypto'

export const OG_SIZE = { width: 1200, height: 630 } as const
const MAX = 120

export const ogText = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, MAX)

export const ogSig = (title: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET || 'og')
    .update(`og:${title}`)
    .digest('hex')
    .slice(0, 16)

/** The card's address for a title (relative; metadataBase / absUrl make it absolute). */
export const ogCardPath = (title: string) => {
  const t = ogText(title)
  return `/og?t=${encodeURIComponent(t)}&h=${ogSig(t)}`
}
