// Marketplace feeds: /feeds/google.xml (Google Merchant Center), /feeds/meta.xml (Facebook / Instagram catalogue,
// the same format), /feeds/rozetka.xml and /feeds/prom.xml (YML), /feeds/hotline.xml (Hotline's own XML). Built by lib/feeds.server from the published
// catalogue, cached an hour (marketplaces fetch them once a few hours). Empty while the shop is closed. Addresses are
// listed in the admin «Налаштування → Фіди для маркетплейсів».
import { feedsClosed, googleFeed, hotlineFeed, loadFeed, ymlFeed } from '@/lib/feeds.server'
import { featureGate } from '@/lib/features'

export const revalidate = 3600

const FILES = ['google.xml', 'meta.xml', 'rozetka.xml', 'prom.xml', 'hotline.xml'] as const
type File = (typeof FILES)[number]

export function generateStaticParams() {
  return FILES.map((file) => ({ file }))
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const off = featureGate('feeds')
  if (off) return off
  const { file } = await params
  if (!FILES.includes(file as File)) return new Response('Not found', { status: 404 })
  const { offers, categories } = (await feedsClosed())
    ? { offers: [], categories: [] }
    : await loadFeed()
  const body =
    file === 'google.xml' || file === 'meta.xml'
      ? googleFeed(offers)
      : file === 'hotline.xml'
        ? hotlineFeed(offers, categories)
        : ymlFeed(offers, categories, file === 'rozetka.xml' ? 'rozetka' : 'prom')
  return new Response(body, {
    // Marketplaces read the file by its address; in search results it would be a copy of the catalogue
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  })
}
